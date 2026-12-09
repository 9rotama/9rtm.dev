import { createHash } from "node:crypto";
import { escapeSvelte } from "mdsvex";
import { PeleError } from "pele";
import {
  type DiagramRenders,
  diagramHtml,
  renderDiagram,
} from "./render-diagram.ts";

const seenPrefixes = new Map<string, number>();

/**
 * Same source on one page would otherwise produce colliding
 * <title>/<desc> ids, so repeat sources get a numeric suffix.
 */
function createIdPrefix(code: string): string {
  const hash = createHash("sha256").update(code).digest("hex").slice(0, 8);
  const base = `mermaid-${hash}`;
  const count = seenPrefixes.get(base) ?? 0;
  seenPrefixes.set(base, count + 1);
  return count === 0 ? base : `${base}-${count}`;
}

export class MermaidRenderError extends Error {
  constructor(code: string, cause: PeleError) {
    const location = cause.line > 0 ? ` (line ${cause.line})` : "";
    super(
      `Failed to render mermaid diagram${location}: ${cause.message}\n\n${code}`,
      { cause },
    );
    this.name = "MermaidRenderError";
  }
}

export function renderMermaidDiagram(code: string): DiagramRenders {
  try {
    return renderDiagram(code, createIdPrefix(code));
  } catch (error) {
    if (error instanceof PeleError) {
      throw new MermaidRenderError(code, error);
    }
    throw error;
  }
}

/** Returns Svelte markup to be embedded by mdsvex's highlighter. */
export function renderMermaidMarkup(code: string): string {
  // escapeSvelte only rewrites "\t", "\r", "\n"; any other backslash would be
  // swallowed by the template literal below.
  const html = escapeSvelte(
    diagramHtml(renderMermaidDiagram(code)).replace(/\\/g, "&#92;"),
  );
  return `<Components.MermaidDiagram>{@html \`${html}\`}</Components.MermaidDiagram>`;
}
