import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { toHtml } from "hast-util-to-html";
import { compile as compileMdsvex } from "mdsvex";
import rehypeUnwrapImages from "rehype-unwrap-images";
import { compile as compileSvelte } from "svelte/compiler";
import { describe, expect, it } from "vitest";
import rehypeInlineFigure from "../src/lib/figure/rehype-inline-figure.ts";
import { sanitizeFigure } from "../src/lib/figure/sanitize.ts";

function run(source: string) {
  const { root, issues } = sanitizeFigure(source);
  return { html: toHtml(root), issues };
}

function svg(body: string, attrs = 'viewBox="0 0 100 100"') {
  return run(`<div><svg ${attrs}>${body}</svg></div>`);
}

describe("sanitizeFigure: clean figures", () => {
  it("keeps an HTML figure with a stylesheet and an inline SVG", () => {
    const source = `<!-- generated -->
<style>
  :host { container-type: inline-size; }
  .steps { display: grid; gap: 1rem; color: var(--color-foreground); }
  @container (min-width: 30rem) { .steps { grid-template-columns: repeat(3, 1fr); } }
  .arrow { fill: url(#g); }
</style>
<div class="steps" role="list">
  <p class="step" role="listitem" style="border: 1px solid var(--color-border)">押す <strong>A &amp; B</strong></p>
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" aria-hidden="true">
    <metadata>tool info</metadata>
    <defs>
      <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker>
      <linearGradient id="g"><stop offset="0" stop-color="var(--color-accent)"/></linearGradient>
    </defs>
    <line class="arrow" x1="0" y1="0" x2="10" y2="0" stroke="currentColor" marker-end="url(#arrow)"/>
    <use href="#arrow" xlink:href="#arrow"/>
    <text x="40" y="30" style="font-family: var(--font-body)">{x} \`y\` \${z}</text>
  </svg>
</div>`;
    const { html, issues } = run(source);
    expect(issues).toEqual([]);
    expect(html).toMatch(/^<style>:host\{container-type:inline-size\}/);
    expect(html).toContain("@container (width>=30rem)");
    expect(html).toContain(".arrow{fill:url(#g)}");
    expect(html).toContain('<div class="steps" role="list">');
    expect(html).toContain('style="border:1px solid var(--color-border)"');
    expect(html).toContain("A &#x26; B");
    expect(html).toContain('<marker id="arrow"');
    expect(html).toContain('marker-end="url(#arrow)"');
    expect(html).toContain('<use href="#arrow">');
    expect(html).toContain("{x} `y` ${z}");
    expect(html).not.toMatch(/xmlns|metadata|<!--/);
  });

  it.each([
    [
      "https://example.com/docs?q=1",
      '<a href="https://example.com/docs?q=1" target="_blank" rel="noopener noreferrer">',
    ],
    ["/notes/like-button", '<a href="/notes/like-button">'],
  ])("allows links to %s", (href, expected) => {
    const { html, issues } = run(`<p><a href="${href}">link</a></p>`);
    expect(issues).toEqual([]);
    expect(html).toContain(expected);
  });

  it("replaces target and rel set by the author", () => {
    const { html, issues } = run(
      '<p><a href="https://example.com" target="_self" rel="opener">x</a></p>',
    );
    expect(issues).toEqual([]);
    expect(html).toContain(
      '<a href="https://example.com/" target="_blank" rel="noopener noreferrer">',
    );
  });
});

describe("sanitizeFigure: hostile HTML", () => {
  it.each([
    ["script", "<script>alert(1)</script>"],
    ["iframe", '<iframe src="https://evil.example"></iframe>'],
    ["object", '<object data="x.swf"></object>'],
    ["embed", '<embed src="x.swf">'],
    ["img", '<img src="https://tracker.example/pixel.png">'],
    ["link", '<link rel="stylesheet" href="https://evil.example/x.css">'],
    ["form", '<form action="https://evil.example"><input></form>'],
    ["button", "<button>x</button>"],
    ["template", '<template shadowrootmode="open">x</template>'],
    ["base", '<base href="https://evil.example/">'],
    [
      "meta",
      '<meta http-equiv="refresh" content="0;url=https://evil.example">',
    ],
  ])("removes <%s> with its whole subtree and reports it", (tag, body) => {
    const { html, issues } = run(`<div>${body}</div>`);
    expect(issues).toContainEqual(`removed element <${tag}>`);
    expect(html).not.toMatch(/evil|alert|swf|tracker|<input/);
  });

  it.each([
    ['onclick="alert(1)"', "onclick"],
    ['ONMOUSEOVER="alert(1)"', "onmouseover"],
  ])("removes event handler %s", (attr, name) => {
    const { html, issues } = run(`<div ${attr}>x</div>`);
    expect(issues).toContainEqual(`removed event handler <div ${name}>`);
    expect(html).not.toContain("alert");
  });

  it.each([
    "javascript:alert(1)",
    " JaVaScRiPt:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "//evil.example",
    "/\\evil.example",
    "relative/path",
    "#section",
    "mailto:me@example.com",
  ])("removes links that are not http(s) or site paths: %s", (href) => {
    const { html, issues } = run(`<p><a href="${href}">x</a></p>`);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatch(/^removed unsafe link <a href>/);
    expect(html).toBe("<p><a>x</a></p>");
  });

  it("removes attributes outside the allowlist", () => {
    const { html, issues } = run(
      '<div data-x="1" tabindex="0" contenteditable hidden>x</div>',
    );
    expect(issues).toEqual([
      "removed attribute <div data-x>",
      "removed attribute <div tabindex>",
      "removed attribute <div contenteditable>",
      "removed attribute <div hidden>",
    ]);
    expect(html).toBe("<div>x</div>");
  });

  it("only allows <style> at the top level", () => {
    const { html, issues } = run("<div><style>p{color:red}</style>x</div>");
    expect(issues).toContainEqual("removed element <style>");
    expect(html).toBe("<div>x</div>");
  });

  it("rejects an empty figure", () => {
    expect(run("<style>p{color:red}</style>").issues).toContainEqual(
      "figure has no content element",
    );
  });

  it("rejects invalid ids", () => {
    const { issues } = run('<div id="1bad">x</div>');
    expect(issues).toEqual(['removed invalid id "1bad"']);
  });
});

describe("sanitizeFigure: hostile CSS", () => {
  it.each([
    ["@import url(https://evil.example/x.css);", "removed CSS rule @import"],
    [
      "@font-face { font-family: x; src: url(https://evil.example/f.woff) }",
      "removed CSS rule @font-face",
    ],
    [
      "@property --p { syntax: '<color>'; inherits: true; initial-value: red }",
      "removed CSS rule @property",
    ],
    [
      "p { background: url(https://evil.example/x.png) }",
      "removed CSS url(https://evil.example/x.png)",
    ],
    [
      "p { --x: url(https://evil.example/x.png) }",
      "removed CSS url(https://evil.example/x.png)",
    ],
    [
      "p { background: u\\72l(https://evil.example/x.png) }",
      "removed CSS url(https://evil.example/x.png)",
    ],
    [
      "p { background-image: image-set('https://evil.example/a.png' 1x) }",
      'removed CSS containing "image-set("',
    ],
    [
      // Inside a custom property the string never reaches the Url visitor.
      "p { --pic: -webkit-image-set('https://evil.example/a.png' 1x); background-image: var(--pic) }",
      'removed CSS containing "-webkit-image-set("',
    ],
    [
      "p { --pic: -moz-element(#x); background-image: var(--pic) }",
      'removed CSS containing "-moz-element("',
    ],
    [
      "p { --pic: -webkit-cross-fade('https://evil.example/a.png', 'https://evil.example/b.png', 50%); background-image: var(--pic) }",
      'removed CSS containing "-webkit-cross-fade("',
    ],
    [
      // The escape only turns into "</style" when Lightning CSS re-serializes it.
      "p::after { content: '\\3c/style>' }",
      'removed CSS containing "</"',
    ],
  ])("rejects the stylesheet: %s", (css, expected) => {
    const { html, issues } = run(`<style>${css}</style><p>x</p>`);
    expect(issues).toContainEqual(expected);
    expect(html).toBe("<p>x</p>");
  });

  it.each([
    [
      "background: url(https://evil.example/x.png)",
      "removed CSS url(https://evil.example/x.png) in <p style>",
    ],
    [
      "background-image: image-set('https://evil.example/a.png' 1x)",
      'removed CSS containing "image-set(" in <p style>',
    ],
  ])("rejects the style attribute: %s", (style, expected) => {
    const { html, issues } = run(`<p style="${style}">x</p>`);
    expect(issues).toContainEqual(expected);
    expect(html).toBe("<p>x</p>");
  });
});

describe("sanitizeFigure: hostile SVG", () => {
  it.each([
    ["foreignObject", "<foreignObject><div>x</div></foreignObject>"],
    ["animate", '<animate attributeName="href" to="javascript:alert(1)"/>'],
    ["set", '<set attributeName="onmouseover" to="alert(1)"/>'],
    ["a", '<a href="https://evil.example"><text>x</text></a>'],
    ["image", '<image href="https://tracker.example/pixel.png"/>'],
    ["style", "<style>@import url(https://evil.example/x.css);</style>"],
    [
      "feImage",
      '<filter id="f"><feImage href="https://evil.example"/></filter>',
    ],
  ])("removes <%s> inside <svg>", (tag, body) => {
    const { html, issues } = svg(`<g>${body}</g>`);
    expect(issues).toContainEqual(`removed element <${tag}>`);
    expect(html).not.toMatch(/evil|alert|tracker/);
  });

  it.each([
    "javascript:alert(1)",
    "data:image/svg+xml;base64,PHN2Zz4=",
    "https://evil.example/sprite.svg#icon",
    "sprite.svg#icon",
    "#",
  ])("only allows same-document fragments in SVG href (%s)", (href) => {
    for (const attr of ["href", "xlink:href"]) {
      const { html, issues } = svg(`<use ${attr}="${href}"/>`);
      expect(issues).toHaveLength(1);
      expect(issues[0]).toMatch(/^removed non-fragment <use (xlink:)?href>/);
      expect(html).toBe(
        '<div><svg viewBox="0 0 100 100"><use></use></svg></div>',
      );
    }
  });

  it.each([
    'fill="url(https://evil.example/x.svg#g)"',
    'filter="url(other.svg#f)"',
    'fill="u\\72l(https://evil.example)"',
    'stroke="expression(alert(1))"',
  ])("removes unsafe presentation values: %s", (attr) => {
    const { html, issues } = svg(`<rect ${attr}/>`);
    expect(issues.join("\n")).toMatch(
      /removed unsafe value <rect (fill|filter|stroke)>/,
    );
    expect(html).not.toMatch(/evil|alert|other\.svg|\\/);
  });

  it("removes an event handler on <svg>", () => {
    const { html, issues } = svg("", 'viewBox="0 0 1 1" onload="alert(1)"');
    expect(issues).toContainEqual("removed event handler <svg onload>");
    expect(html).not.toContain("alert");
  });
});

async function makeNote(files: Record<string, string>) {
  const root = await mkdtemp(path.join(tmpdir(), "figure-"));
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
      rehypeInlineFigure(),
    ],
  });
  return compiled!.code;
}

const FIGURE =
  "<style>p{color:var(--color-accent)}</style><p>{x} `y` ${z} &lt;/script&gt;</p>";

describe("rehypeInlineFigure", () => {
  it("inlines a standalone figure in a declarative shadow root", async () => {
    const { markdownPath } = await makeNote({ "note/flow.html": FIGURE });
    const code = await compileNote(
      'intro\n\n![処理の流れ {a}](./note/flow.html "図1: 流れ")\n',
      markdownPath,
    );
    expect(code).toMatch(/<figure class="mt-8 mb-8" aria-label="処理の流れ/);
    expect(code).toContain('style="contain: paint"');
    expect(code).toMatch(
      /<figcaption\s+class="text-muted mt-2 text-center text-sm"\s*>図1: 流れ<\/figcaption><\/figure>/,
    );
    expect(code).not.toContain("<img");

    const { js } = compileSvelte(code, { generate: "server" });
    const literal = /\{@html ("(?:[^"\\]|\\.)*")\}/.exec(code)![1];
    const html = JSON.parse(literal) as string;
    expect(html).toMatch(
      /^<note-figure><template shadowrootmode="open"><style>:host\{display:block\}.*<\/style><style>p\{color:var\(--color-accent\)\}<\/style>/,
    );
    expect(html).toContain("<p>{x} `y` ${z} &#x3C;/script></p>");
    expect(html).toMatch(/<\/template><\/note-figure>$/);
    // The literal must not end the component's markup early.
    expect(literal).not.toContain("<");
    expect(js.code).toContain("note-figure");
  });

  it("omits aria-label when the alt text is empty", async () => {
    const { markdownPath } = await makeNote({ "note/flow.html": FIGURE });
    const code = await compileNote("![](./note/flow.html)\n", markdownPath);
    expect(code).toContain('<figure class="mt-8 mb-8">');
  });

  it("refuses a figure inside a paragraph", async () => {
    const { markdownPath } = await makeNote({ "note/flow.html": FIGURE });
    await expect(
      compileNote("text ![icon](./note/flow.html) text\n", markdownPath),
    ).rejects.toThrow(/must stand alone/);
  });

  it.each([
    "![remote](https://example.com/a.html)",
    "![abs](/a.html)",
    "![svg](./note/a.svg)",
  ])("leaves other images as <img>: %s", async (markdown) => {
    const { markdownPath } = await makeNote({});
    const code = await compileNote(`${markdown}\n`, markdownPath);
    expect(code).toContain("<img");
    expect(code).not.toContain("note-figure");
  });

  it("fails the build when the figure needed sanitizing", async () => {
    const { markdownPath } = await makeNote({
      "note/bad.html":
        '<div onclick="alert(1)"><script>alert(2)</script></div>',
    });
    await expect(
      compileNote("![x](./note/bad.html)\n", markdownPath),
    ).rejects.toThrow(
      /Rejected figure HTML .*bad\.html:\n {2}- removed element <script>\n {2}- removed event handler <div onclick>/,
    );
  });

  it("refuses figure paths outside the note directory", async () => {
    const { root, markdownPath } = await makeNote({});
    await writeFile(path.join(root, "secret.html"), FIGURE);
    await expect(
      compileNote("![x](../secret.html)\n", markdownPath),
    ).rejects.toThrow(/must live under/);
  });

  it("fails when the referenced figure does not exist", async () => {
    const { markdownPath } = await makeNote({});
    await expect(
      compileNote("![x](./note/missing.html)\n", markdownPath),
    ).rejects.toThrow(/ENOENT/);
  });
});
