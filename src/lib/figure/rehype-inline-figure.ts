import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Element, ElementContent, Root } from "hast";
import { toHtml } from "hast-util-to-html";
import type { Plugin } from "unified";
import type { Node } from "unist";
import { FIGURE_ELEMENT } from "./note-figure.ts";
import { sanitizeFigure } from "./sanitize.ts";

/**
 * The vfile shape differs between unified generations: vfile 4 (mdsvex)
 * carries a custom `filename`, newer ones use `path`.
 */
type SourceFile = { path?: string; filename?: string; history?: string[] };

type Parent = Root | Element;

/**
 * Applied before the figure's own stylesheet. Page styles do not reach into
 * the shadow root, so links would otherwise fall back to the UA blue.
 */
const BASE_STYLESHEET = ":host{display:block}a{color:var(--color-link)}";

export class InlineFigureError extends Error {
  constructor(figurePath: string, issues: string[]) {
    super(
      `Rejected figure HTML ${figurePath}:\n` +
        issues.map((issue) => `  - ${issue}`).join("\n"),
    );
    this.name = "InlineFigureError";
  }
}

function sourcePath(file: SourceFile | undefined): string | undefined {
  return file?.path ?? file?.filename ?? file?.history?.at(-1);
}

/** Only plain relative paths are inlined; URLs and site-absolute paths stay <img>. */
function localFigurePath(src: unknown): string | null {
  if (typeof src !== "string") return null;
  if (/^[a-z][a-z\d+.-]*:|^\/|^\\|[?#]/i.test(src)) return null;
  // mdsvex percent-encodes braces in image URLs; decode the rest too so
  // file names with spaces work.
  const decoded = decodeURIComponent(src);
  return /\.html$/i.test(decoded) ? decoded : null;
}

/**
 * Svelte must not hydrate the figure as template markup: the HTML parser
 * removes `<template shadowrootmode>` from the light DOM, so the nodes
 * Svelte expects would be missing. `{@html}` hydrates by skipping to its end
 * anchor, and its value as a JS string also keeps braces from being read as
 * template expressions.
 */
function htmlBlock(html: string): ElementContent {
  const literal = JSON.stringify(html).replace(/</g, "\\u003c");
  return {
    type: "raw",
    value: `{@html ${literal}}`,
  } as unknown as ElementContent;
}

function buildFigure(
  content: Root,
  alt: string,
  caption: string | undefined,
): Element {
  const shadow =
    `<${FIGURE_ELEMENT}><template shadowrootmode="open">` +
    `<style>${BASE_STYLESHEET}</style>${toHtml(content)}` +
    `</template></${FIGURE_ELEMENT}>`;
  const children: ElementContent[] = [
    {
      type: "element",
      tagName: "div",
      properties: {
        className: [
          "border-border-solid",
          "overflow-x-auto",
          "rounded-lg",
          "border",
        ],
        // Fixed or absolutely positioned content inside the figure cannot
        // escape this box and cover the page's own UI. Set here, outside the
        // shadow root, so the figure's stylesheet cannot override it.
        style: "contain: paint",
      },
      children: [htmlBlock(shadow)],
    },
  ];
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
    properties: {
      className: ["mt-8", "mb-8"],
      ...(alt ? { ariaLabel: alt } : {}),
    },
    children,
  };
}

type Target = { parent: Parent; node: Element; figurePath: string };

function collect(parent: Parent, baseDir: string, targets: Target[]): void {
  for (const child of parent.children) {
    if (child.type !== "element") continue;
    if (child.tagName === "img") {
      const relative = localFigurePath(child.properties.src);
      if (relative) {
        const figurePath = path.resolve(baseDir, relative);
        if (!figurePath.startsWith(baseDir + path.sep)) {
          throw new Error(
            `Figure HTML must live under ${baseDir}: ${String(child.properties.src)}`,
          );
        }
        if (parent.type !== "root") {
          throw new Error(
            `Figure HTML must stand alone in its own paragraph: ${String(child.properties.src)}`,
          );
        }
        targets.push({ parent, node: child, figurePath });
      }
    }
    collect(child, baseDir, targets);
  }
}

/**
 * Replaces Markdown images that point at local `.html` files with the
 * sanitized HTML itself, rendered in a declarative shadow root so the
 * figure's own stylesheet stays scoped to it while inherited properties
 * (color, fonts, the site's custom properties) still follow the page theme.
 *
 * Works on plain hast and does not depend on mdsvex; only the `{@html}`
 * wrapper is Svelte syntax.
 */
export async function inlineFigures(
  tree: Root,
  markdownPath: string,
): Promise<Root> {
  const baseDir = path.dirname(path.resolve(markdownPath));
  const targets: Target[] = [];
  collect(tree, baseDir, targets);

  await Promise.all(
    targets.map(async ({ parent, node, figurePath }) => {
      const source = await readFile(figurePath, "utf8");
      const { root, issues } = sanitizeFigure(source);
      const displayPath = path.relative(process.cwd(), figurePath);
      // Figures are authored in this repository, so anything the sanitizer
      // had to remove is a bug in the file: fail instead of shipping a
      // silently altered (or empty) figure.
      if (issues.length > 0) throw new InlineFigureError(displayPath, issues);

      const alt =
        typeof node.properties.alt === "string" ? node.properties.alt : "";
      const caption =
        typeof node.properties.title === "string"
          ? node.properties.title
          : undefined;
      const at = parent.children.indexOf(node);
      parent.children.splice(at, 1, buildFigure(root, alt, caption));
    }),
  );
  return tree;
}

export function rehypeInlineFigure(): Plugin<[], Node, Node> {
  return function attacher() {
    return async (tree: Node, file: unknown) => {
      if (tree.type !== "root") return tree;
      const markdownPath = sourcePath(file as SourceFile | undefined);
      if (!markdownPath) return tree;
      return inlineFigures(tree as Root, markdownPath);
    };
  };
}

export default rehypeInlineFigure;
