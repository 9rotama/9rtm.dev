import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Element, ElementContent, Root, RootContent } from "hast";
import { toHtml } from "hast-util-to-html";
import type { Plugin } from "unified";
import type { Node } from "unist";
import { sanitizeSvg } from "./sanitize.ts";

/**
 * The vfile shape differs between unified generations: vfile 4 (mdsvex)
 * carries a custom `filename`, newer ones use `path`.
 */
type SourceFile = { path?: string; filename?: string; history?: string[] };

type Parent = Root | Element;

export class InlineSvgError extends Error {
  constructor(svgPath: string, issues: string[]) {
    super(
      `Rejected diagram SVG ${svgPath}:\n` +
        issues.map((issue) => `  - ${issue}`).join("\n"),
    );
    this.name = "InlineSvgError";
  }
}

function sourcePath(file: SourceFile | undefined): string | undefined {
  return file?.path ?? file?.filename ?? file?.history?.at(-1);
}

/** Only plain relative paths are inlined; URLs and site-absolute paths stay <img>. */
function localSvgPath(src: unknown): string | null {
  if (typeof src !== "string") return null;
  if (/^[a-z][a-z\d+.-]*:|^\/|^\\|[?#]/i.test(src)) return null;
  // mdsvex percent-encodes braces in image URLs; decode the rest too so
  // file names with spaces work.
  const decoded = decodeURIComponent(src);
  return /\.svg$/i.test(decoded) ? decoded : null;
}

function idPrefixFor(seed: string): string {
  return `svg-${createHash("sha256").update(seed).digest("hex").slice(0, 8)}-`;
}

// Text and attribute values of an embedded SVG must not be read as template
// expressions by Svelte (and similar) compilers. Entities are equivalent HTML
// and the sanitized SVG contains no raw-text elements, so this is lossless.
function escapeBraces(html: string): string {
  return html.replace(/{/g, "&#123;").replace(/}/g, "&#125;");
}

function decorate(svg: Element, alt: string): Element {
  // The Markdown alt text is the single source of the accessible name; a
  // root <title> would also show up as a hover tooltip over the whole figure.
  const children = svg.children.filter(
    (child) => !(child.type === "element" && child.tagName === "title"),
  );
  const a11y = alt ? { role: "img", ariaLabel: alt } : { ariaHidden: "true" };
  return {
    ...svg,
    properties: {
      ...svg.properties,
      ...a11y,
      className: [
        "border-border-solid",
        "h-auto",
        "w-full",
        "rounded-lg",
        "border",
      ],
    },
    children,
  };
}

function buildReplacement(
  svgHtml: string,
  caption: string | undefined,
  asFigure: boolean,
): RootContent {
  const raw = { type: "raw", value: svgHtml } as unknown as ElementContent;
  if (!asFigure) return raw;
  const children: ElementContent[] = [raw];
  if (caption) {
    children.push({
      type: "element",
      tagName: "figcaption",
      properties: {
        className: ["text-muted", "mt-2", "text-center", "text-sm"],
      },
      children: [{ type: "text", value: caption }],
    });
  }
  return {
    type: "element",
    tagName: "figure",
    properties: { className: ["mt-8", "mb-8"] },
    children,
  };
}

type Target = { parent: Parent; node: Element; svgPath: string };

function collect(parent: Parent, baseDir: string, targets: Target[]): void {
  for (const child of parent.children) {
    if (child.type !== "element") continue;
    if (child.tagName === "img") {
      const relative = localSvgPath(child.properties.src);
      if (relative) {
        const svgPath = path.resolve(baseDir, relative);
        if (!svgPath.startsWith(baseDir + path.sep)) {
          throw new Error(
            `Diagram SVG must live under ${baseDir}: ${String(child.properties.src)}`,
          );
        }
        targets.push({ parent, node: child, svgPath });
      }
    }
    collect(child, baseDir, targets);
  }
}

/**
 * Replaces Markdown images that point at local `.svg` files with the
 * sanitized SVG markup itself, so the diagram can follow the page's CSS
 * (currentColor, custom properties, the `.dark` class).
 *
 * Works on plain hast and does not depend on mdsvex or Svelte.
 */
export async function inlineSvgImages(
  tree: Root,
  markdownPath: string,
): Promise<Root> {
  const baseDir = path.dirname(path.resolve(markdownPath));
  const targets: Target[] = [];
  collect(tree, baseDir, targets);

  await Promise.all(
    targets.map(async ({ parent, node, svgPath }, index) => {
      const source = await readFile(svgPath, "utf8");
      const seed = `${path.basename(markdownPath)}:${path.relative(baseDir, svgPath)}:${index}`;
      const { svg, issues } = sanitizeSvg(source, {
        idPrefix: idPrefixFor(seed),
      });
      const displayPath = path.relative(process.cwd(), svgPath);
      // Diagrams are authored in this repository, so anything the sanitizer
      // had to remove is a bug in the file: fail instead of shipping a
      // silently altered (or empty) figure.
      if (!svg || issues.length > 0)
        throw new InlineSvgError(displayPath, issues);

      const alt =
        typeof node.properties.alt === "string" ? node.properties.alt : "";
      const caption =
        typeof node.properties.title === "string"
          ? node.properties.title
          : undefined;
      const html = escapeBraces(toHtml(decorate(svg, alt)));
      const replacement = buildReplacement(
        html,
        caption,
        parent.type === "root",
      );
      const at = parent.children.indexOf(node);
      parent.children.splice(at, 1, replacement as Element);
    }),
  );
  return tree;
}

export function rehypeInlineSvg(): Plugin<[], Node, Node> {
  return function attacher() {
    return async (tree: Node, file: unknown) => {
      if (tree.type !== "root") return tree;
      const markdownPath = sourcePath(file as SourceFile | undefined);
      if (!markdownPath) return tree;
      return inlineSvgImages(tree as Root, markdownPath);
    };
  };
}

export default rehypeInlineSvg;
