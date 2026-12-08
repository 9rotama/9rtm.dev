import { createHash } from "node:crypto";
import { escapeSvelte } from "mdsvex";
import { PeleError, render } from "pele";
import { addPieLabelPills } from "./pie-label-pills.ts";

// Keep in sync with --font-body in src/app.css. render() only uses this to
// estimate label widths, so the visible font still comes from --pele-font.
export const MERMAID_FONT_FAMILY =
  '"Mona Sans", "Helvetica Neue", Arial, "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", Meiryo, sans-serif';
export const MERMAID_FONT_FAMILY_MONO =
  '"Mona Sans Mono", Consolas, "Courier New", Courier, Monaco, monospace';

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

export function renderMermaidSvg(code: string): string {
  try {
    const { svg } = render(code, {
      idPrefix: createIdPrefix(code),
      fontFamily: MERMAID_FONT_FAMILY,
      fontFamilyMono: MERMAID_FONT_FAMILY_MONO,
    });
    return addPieLabelPills(svg);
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
  const svg = escapeSvelte(renderMermaidSvg(code).replace(/\\/g, "&#92;"));
  return `<Components.MermaidDiagram>{@html \`${svg}\`}</Components.MermaidDiagram>`;
}
