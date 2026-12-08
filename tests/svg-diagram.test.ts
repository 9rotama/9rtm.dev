import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { toHtml } from "hast-util-to-html";
import { compile as compileMdsvex } from "mdsvex";
import rehypeUnwrapImages from "rehype-unwrap-images";
import { compile as compileSvelte } from "svelte/compiler";
import { describe, expect, it } from "vitest";
import rehypeInlineSvg from "../src/lib/svg-diagram/rehype-inline-svg.ts";
import { sanitizeSvg } from "../src/lib/svg-diagram/sanitize.ts";

const PREFIX = "p-";

function run(body: string, attrs = 'viewBox="0 0 100 100"') {
  const { svg, issues } = sanitizeSvg(`<svg ${attrs}>${body}</svg>`, {
    idPrefix: PREFIX,
  });
  return { html: svg ? toHtml(svg) : "", issues };
}

describe("sanitizeSvg: clean diagrams", () => {
  it("keeps an AI-style diagram unchanged apart from ids, without issues", () => {
    const source = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" viewBox="0 0 200 100" role="img" aria-label="ai label">
  <!-- generated -->
  <metadata>tool info</metadata>
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M0 0L10 5L0 10z" fill="currentColor"/>
    </marker>
    <linearGradient id="g"><stop offset="0" stop-color="var(--theme-accent)"/></linearGradient>
  </defs>
  <rect x="10" y="10" width="60" height="30" rx="4" fill="url(#g)" stroke="currentColor" style="stroke-width: 2; fill-opacity: .5"/>
  <line x1="70" y1="25" x2="130" y2="25" stroke="currentColor" marker-end="url(#arrow)"/>
  <use href="#arrow" xlink:href="#arrow"/>
  <text x="40" y="30" text-anchor="middle" font-family="'Mona Sans', sans-serif" style="fill: var(--color-foreground)">A &amp; B</text>
</svg>`;
    const { svg, issues } = sanitizeSvg(source, { idPrefix: PREFIX });
    expect(issues).toEqual([]);
    const html = toHtml(svg!);
    expect(html).toContain('<marker id="p-arrow"');
    expect(html).toContain('id="p-g"');
    expect(html).toContain('fill="url(#p-g)"');
    expect(html).toContain('marker-end="url(#p-arrow)"');
    expect(html).toContain('<use href="#p-arrow">');
    expect(html).toContain('style="stroke-width:2;fill-opacity:.5"');
    expect(html).toContain("A &#x26; B");
    expect(html).not.toMatch(/xmlns|metadata|<!--|role=|aria-label|version=/);
  });

  it("rewrites fragment references inside style attributes", () => {
    const { html, issues } = run(
      '<clipPath id="c"><rect width="1" height="1"/></clipPath><g style="clip-path: url( \'#c\' )"/>',
    );
    expect(issues).toEqual([]);
    expect(html).toContain('style="clip-path:url(#p-c)"');
  });
});

describe("sanitizeSvg: hostile input", () => {
  it.each([
    ["script", "<script>alert(1)</script>"],
    ["foreignObject", "<foreignObject><div>x</div></foreignObject>"],
    ["iframe", '<iframe src="https://evil.example"></iframe>'],
    ["object", '<object data="x.swf"></object>'],
    ["animate", '<animate attributeName="href" to="javascript:alert(1)"/>'],
    ["set", '<set attributeName="onmouseover" to="alert(1)"/>'],
    [
      "animateTransform",
      '<animateTransform attributeName="transform" type="rotate"/>',
    ],
    ["animateMotion", '<animateMotion path="M0 0"/>'],
    ["a", '<a href="https://evil.example"><text>x</text></a>'],
    ["image", '<image href="https://tracker.example/pixel.png"/>'],
    [
      "style",
      "<style>@import url(https://evil.example/x.css); body{display:none}</style>",
    ],
    [
      "feImage",
      '<filter id="f"><feImage href="https://evil.example"/></filter>',
    ],
  ])("removes <%s> with its whole subtree and reports it", (tag, body) => {
    const { html, issues } = run(`<g>${body}</g>`);
    expect(issues).toContainEqual(`removed element <${tag}>`);
    expect(html).not.toMatch(/evil|alert|swf|tracker|display:none|<div/);
  });

  it.each([
    ['onload="alert(1)"', "onload"],
    ['ONCLICK="alert(1)"', "onclick"],
    ['onmouseover="alert(1)"', "onmouseover"],
    ['onbegin="alert(1)"', "onbegin"],
  ])("removes event handler %s", (attr, name) => {
    const { html, issues } = run(`<rect ${attr} width="1"/>`);
    expect(issues).toContainEqual(`removed event handler <rect ${name}>`);
    expect(html).not.toContain("alert");
  });

  it("removes an event handler on the root element", () => {
    const { html, issues } = run("", 'viewBox="0 0 1 1" onload="alert(1)"');
    expect(issues).toContainEqual("removed event handler <svg onload>");
    expect(html).not.toContain("alert");
  });

  it.each([
    "javascript:alert(1)",
    " JaVaScRiPt:alert(1)",
    "data:image/svg+xml;base64,PHN2Zz4=",
    "https://evil.example/sprite.svg#icon",
    "//evil.example/sprite.svg#icon",
    "sprite.svg#icon",
    "#",
    "#bad id",
  ])("only allows same-document fragments in href (%s)", (href) => {
    for (const attr of ["href", "xlink:href"]) {
      const { html, issues } = run(`<use ${attr}="${href}"/>`);
      expect(issues).toHaveLength(1);
      expect(issues[0]).toMatch(/^removed non-fragment <use (xlink:)?href>/);
      expect(html).toBe('<svg viewBox="0 0 100 100"><use></use></svg>');
    }
  });

  it.each([
    'fill="url(https://evil.example/x.svg#g)"',
    "fill=\"url('data:image/png;base64,AAAA')\"",
    'filter="url(other.svg#f)"',
    'fill="u\\72l(https://evil.example)"',
    'fill="javascript:alert(1)"',
    'stroke="expression(alert(1))"',
    'fill="red" transform="url (https://evil.example)"',
  ])("removes unsafe presentation values: %s", (attr) => {
    const { html, issues } = run(`<rect ${attr}/>`);
    expect(issues.join("\n")).toMatch(
      /removed unsafe value <rect (fill|filter|stroke|transform)>/,
    );
    expect(html).not.toMatch(/evil|data:|alert|other\.svg|\\/);
  });

  it.each([
    [
      "background: url(https://evil.example/x.png)",
      'removed style property "background"',
    ],
    [
      "fill: url(https://evil.example/x.svg#g)",
      'removed style "fill: url(https://evil.example/x.svg#g)"',
    ],
    [
      "fill: u\\72l(https://evil.example)",
      'removed style "fill: u\\72l(https://evil.example)"',
    ],
    [
      "fill: expression(alert(1))",
      'removed style "fill: expression(alert(1))"',
    ],
    [
      "fill: red; @import url(https://evil.example)",
      'removed style property "@import url(https"',
    ],
    ["position: fixed; inset: 0", 'removed style property "position"'],
    ["animation: spin 1s infinite", 'removed style property "animation"'],
    ["transition: all 1s", 'removed style property "transition"'],
    ["fill: red /* comment */", 'removed style "fill: red /* comment */"'],
    [
      "fill: image-set('https://evil.example' 1x)",
      "removed style \"fill: image-set('https://evil.example' 1x)\"",
    ],
  ])("removes unsafe style declarations: %s", (style, expected) => {
    const { html, issues } = run(`<rect style="${style}"/>`);
    expect(issues).toContainEqual(expected);
    expect(html).not.toMatch(
      /evil|expression|position|animation|transition|comment/,
    );
  });

  it("keeps the safe declarations of a partly unsafe style", () => {
    const { html } = run(
      '<rect style="fill: red; position: fixed; stroke: currentColor"/>',
    );
    expect(html).toContain('style="fill:red;stroke:currentColor"');
  });

  it("removes attributes outside the allowlist, including class", () => {
    const { html, issues } = run(
      '<rect class="fixed inset-0" data-x="1" tabindex="0" width="1"/>',
    );
    expect(issues).toEqual([
      "removed attribute <rect class>",
      "removed attribute <rect data-x>",
      "removed attribute <rect tabindex>",
    ]);
    expect(html).toBe(
      '<svg viewBox="0 0 100 100"><rect width="1"></rect></svg>',
    );
  });

  it("prefixes ids so they cannot clobber or collide with page ids", () => {
    const { html, issues } = run('<g id="main-content"/><g id="1bad"/>');
    expect(issues).toEqual(['removed invalid id "1bad"']);
    expect(html).toContain('id="p-main-content"');
    expect(html).not.toContain('id="main-content"');
  });

  // The HTML parser closes the SVG at these tags, so they end up as siblings.
  it.each([
    "<p>escape</p><img src=x onerror=alert(1)>",
    '<embed src="x.swf">',
    "<div><script>alert(1)</script></div>",
  ])("rejects HTML that breaks out of the SVG root: %s", (body) => {
    const { svg, issues } = sanitizeSvg(
      `<svg viewBox="0 0 1 1">${body}</svg>`,
      {
        idPrefix: PREFIX,
      },
    );
    expect(svg).toBeNull();
    expect(issues).toContain("expected exactly one <svg> root element");
  });

  it.each([
    ["not svg", "<div>hello</div>"],
    ["two roots", '<svg viewBox="0 0 1 1"></svg><svg viewBox="0 0 1 1"></svg>'],
    ["trailing html", '<svg viewBox="0 0 1 1"></svg><script>alert(1)</script>'],
    ["empty", ""],
  ])("rejects documents that are not a single <svg> (%s)", (_name, source) => {
    const { svg, issues } = sanitizeSvg(source, { idPrefix: PREFIX });
    expect(svg).toBeNull();
    expect(issues).toContain("expected exactly one <svg> root element");
  });

  it("reports a DOCTYPE with an internal subset (entity tricks) as a parse error", () => {
    const { issues } = sanitizeSvg(
      '<!DOCTYPE svg [<!ENTITY x "y">]><svg viewBox="0 0 1 1"><text>&x;</text></svg>',
      { idPrefix: PREFIX },
    );
    expect(issues.some((issue) => issue.startsWith("parse error"))).toBe(true);
  });

  it("requires a viewBox", () => {
    const { issues } = run("", 'width="10" height="10"');
    expect(issues).toEqual(["<svg> must have a viewBox"]);
  });
});

async function makeNote(files: Record<string, string>) {
  const root = await mkdtemp(path.join(tmpdir(), "svg-diagram-"));
  const notes = path.join(root, "notes");
  for (const [name, content] of Object.entries(files)) {
    const full = path.join(notes, name);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, content);
  }
  return { root, markdownPath: path.join(notes, "note.md") };
}

async function compileNote(markdown: string, markdownPath: string) {
  const compiled = await compileMdsvex(markdown, {
    filename: markdownPath,
    extensions: [".md"],
    rehypePlugins: [
      // @ts-expect-error mdsvex still uses unified 9 types; this plugin accepts HAST roots.
      rehypeUnwrapImages,
      rehypeInlineSvg(),
    ],
  });
  return compiled!.code;
}

const DIAGRAM =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><title>old</title><text>{x} `y` ${z}</text></svg>';

describe("rehypeInlineSvg", () => {
  it("inlines a standalone diagram as a figure with alt and caption", async () => {
    const { markdownPath } = await makeNote({ "note/flow.svg": DIAGRAM });
    const code = await compileNote(
      'intro\n\n![処理の流れ {a}](./note/flow.svg "図1: 流れ")\n',
      markdownPath,
    );
    expect(code).toMatch(
      /<figure class="mt-8 mb-8"><svg viewBox="0 0 10 10" role="img"/,
    );
    expect(code).toContain('aria-label="処理の流れ &#123;a&#125;"');
    expect(code).toContain("<text>&#123;x&#125; `y` $&#123;z&#125;</text>");
    expect(code).toMatch(
      /<figcaption\s+class="text-muted mt-2 text-center text-sm"\s*>図1: 流れ<\/figcaption><\/figure>/,
    );
    expect(code).not.toContain("<title>");
    expect(code).not.toContain("<img");
    expect(() => compileSvelte(code, { generate: "server" })).not.toThrow();
  });

  it("hides diagrams with empty alt from assistive technology", async () => {
    const { markdownPath } = await makeNote({ "note/flow.svg": DIAGRAM });
    const code = await compileNote("![](./note/flow.svg)\n", markdownPath);
    expect(code).toContain('aria-hidden="true"');
    expect(code).not.toContain('role="img"');
  });

  it("inlines without a figure when the image is part of a paragraph", async () => {
    const { markdownPath } = await makeNote({ "note/flow.svg": DIAGRAM });
    const code = await compileNote(
      "text ![icon](./note/flow.svg) text\n",
      markdownPath,
    );
    expect(code).toMatch(/<p>text <svg [^>]*aria-label="icon"/);
    expect(code).not.toContain("<figure");
  });

  it("gives each embedded diagram distinct id prefixes", async () => {
    const { markdownPath } = await makeNote({
      "note/a.svg": '<svg viewBox="0 0 1 1"><g id="x"/><use href="#x"/></svg>',
    });
    const code = await compileNote(
      "![a](./note/a.svg)\n\n![a](./note/a.svg)\n",
      markdownPath,
    );
    const ids = [...code.matchAll(/<g id="(svg-[0-9a-f]{8}-x)"/g)].map(
      (m) => m[1],
    );
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) expect(code).toContain(`href="#${id}"`);
  });

  it.each([
    "![remote](https://example.com/a.svg)",
    "![abs](/a.svg)",
    "![png](./note/a.png)",
  ])("leaves non-local or non-SVG images as <img>: %s", async (markdown) => {
    const { markdownPath } = await makeNote({});
    const code = await compileNote(`${markdown}\n`, markdownPath);
    expect(code).toContain("<img");
    expect(code).not.toContain("<svg");
  });

  it("fails the build when the SVG needed sanitizing", async () => {
    const { markdownPath } = await makeNote({
      "note/bad.svg":
        '<svg viewBox="0 0 1 1" onload="alert(1)"><script>alert(2)</script></svg>',
    });
    await expect(
      compileNote("![x](./note/bad.svg)\n", markdownPath),
    ).rejects.toThrow(
      /Rejected diagram SVG .*bad\.svg:\n {2}- removed element <script>\n {2}- removed event handler <svg onload>/,
    );
  });

  it("refuses SVG paths outside the note directory", async () => {
    const { root, markdownPath } = await makeNote({});
    await writeFile(path.join(root, "secret.svg"), DIAGRAM);
    await expect(
      compileNote("![x](../secret.svg)\n", markdownPath),
    ).rejects.toThrow(/must live under/);
  });

  it("fails when the referenced SVG does not exist", async () => {
    const { markdownPath } = await makeNote({});
    await expect(
      compileNote("![x](./note/missing.svg)\n", markdownPath),
    ).rejects.toThrow(/ENOENT/);
  });
});
