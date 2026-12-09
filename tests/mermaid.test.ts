import { compile as compileMdsvex } from "mdsvex";
import { render as renderSsr } from "svelte/server";
import { compile as compileSvelte } from "svelte/compiler";
import { expect, it } from "vitest";
import {
  MermaidRenderError,
  renderMermaidMarkup,
  renderMermaidDiagram,
} from "../src/lib/mermaid/render-mermaid.ts";
import {
  NARROW_MAX_WIDTH,
  WIDE_MAX_WIDTH,
} from "../src/lib/mermaid/render-diagram.ts";
import { readSiteFontStack } from "../src/lib/mermaid/site-fonts.ts";

const renderMermaidSvg = (code: string) => renderMermaidDiagram(code).wide;

const svgWidth = (svg: string) => Number(svg.match(/ width="([\d.]+)"/)?.[1]);

async function renderMarkdownToHtml(markdown: string): Promise<string> {
  const compiled = await compileMdsvex(markdown, {
    highlight: {
      highlighter: async (code, lang) =>
        lang === "mermaid" ? renderMermaidMarkup(code) : code,
    },
  });
  if (!compiled) throw new Error("mdsvex returned nothing");

  // Stand-in for the mdsvex layout, which provides <Components.*>.
  const stub =
    "const Components = { MermaidDiagram: ($$renderer, { children }) => children($$renderer) };";
  const source = compiled.code.includes("<script>")
    ? compiled.code.replace("<script>", `<script>\n${stub}`)
    : `<script>\n${stub}\n</script>\n${compiled.code}`;
  const { js } = compileSvelte(source, { generate: "server" });
  const runtime = JSON.stringify(import.meta.resolve("svelte/internal/server"));
  const url = `data:text/javascript;base64,${Buffer.from(
    js.code.replace(/['"]svelte\/internal\/server['"]/g, () => runtime),
  ).toString("base64")}`;
  const { default: Component } = await import(/* @vite-ignore */ url);
  return renderSsr(Component).body;
}

it("renders a mermaid code block as an inline SVG", async () => {
  const html = await renderMarkdownToHtml(
    "```mermaid\nflowchart LR\n  A[記事] --> B[SVG]\n```\n",
  );

  expect(html).toContain('<svg xmlns="http://www.w3.org/2000/svg" class="pele');
  expect(html).toContain("記事");
  expect(html).not.toContain("flowchart LR");
});

it("keeps braces, backticks, dollars and backslashes in labels", async () => {
  const label = "a{b}`c`${d}\\x";
  const html = await renderMarkdownToHtml(
    `\`\`\`mermaid\nflowchart LR\n  A["${label}"] --> B\n\`\`\`\n`,
  );

  // The browser decodes these entities when it parses the {@html} output.
  const decoded = html.replace(/&#(\d+);/g, (_, code: string) =>
    String.fromCharCode(Number(code)),
  );
  expect(decoded).toContain(`>${label}</text>`);
});

it("gives each diagram its own id prefix even for identical sources", () => {
  const source = "flowchart LR\n  accTitle: T\n  A --> B";
  const ids = [renderMermaidSvg(source), renderMermaidSvg(source)].map(
    (svg) => svg.match(/<title id="([^"]+)"/)?.[1],
  );

  expect(ids[0]).toBeDefined();
  expect(ids[0]).not.toBe(ids[1]);
});

it("measures labels with the exact --font-body stack from app.css and leaves colors to CSS variables", () => {
  const svg = renderMermaidSvg("flowchart LR\n  A --> B");
  const fontBody = readSiteFontStack("font-body").replaceAll('"', "&quot;");

  expect(fontBody).toContain("Mona Sans");
  expect(svg).toContain(`var(--pele-font,${fontBody})`);
  expect(svg).toContain("var(--pele-bg,");
});

it("fails with the diagram source and line when the syntax is invalid", () => {
  const run = () => renderMermaidSvg("flowchart LR\n  A -->");

  expect(run).toThrow(MermaidRenderError);
  expect(run).toThrow(/line 2/);
  expect(run).toThrow(/A -->/);
});

it("fails when the diagram type is not supported", () => {
  expect(() => renderMermaidSvg("not a diagram")).toThrow(MermaidRenderError);
});

it("puts a pill behind each in-slice pie label but not behind outside labels", () => {
  const svg = renderMermaidSvg('pie\n  "a": 60\n  "b": 37\n  "c": 3');
  const [inside = "", outside] =
    svg.match(/<g class="pele-slice-labels"[\s\S]*?<\/g>/g) ?? [];

  expect(inside).toContain("<text");
  expect(inside.match(/mermaid-slice-label-pill/g)).toHaveLength(
    inside.match(/<text/g)?.length ?? 0,
  );
  expect(outside).toBeDefined();
  expect(outside).not.toContain("mermaid-slice-label-pill");
});

it("lays diagrams out to fit the article column instead of shrinking them", () => {
  const flowchart = renderMermaidDiagram(
    "flowchart LR\n  A[記事のMarkdown] --> B{判定} --> C[pele render] --> D[(SVG)] --> E([ページに埋め込み])",
  );
  const chart = renderMermaidDiagram(
    'xychart\n  x-axis ["1月", "2月", "3月"]\n  bar [1, 3, 2]',
  );

  expect(svgWidth(flowchart.wide)).toBeLessThanOrEqual(WIDE_MAX_WIDTH);
  expect(svgWidth(chart.wide)).toBeLessThanOrEqual(WIDE_MAX_WIDTH);
  expect(svgWidth(chart.narrow ?? "")).toBeLessThanOrEqual(NARROW_MAX_WIDTH);
});

it("renders a single layout when the diagram already fits on phones", () => {
  const { narrow } = renderMermaidDiagram("flowchart TB\n  A --> B");

  expect(narrow).toBeUndefined();
});
