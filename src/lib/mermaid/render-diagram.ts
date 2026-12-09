import { render } from "pele";
import { addPieLabelPills } from "./pie-label-pills.ts";

// Keep in sync with --font-body in src/app.css. render() only uses this to
// estimate label widths, so the visible font still comes from --pele-font.
export const MERMAID_FONT_FAMILY =
  '"Mona Sans", "Helvetica Neue", Arial, "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", Meiryo, sans-serif';
export const MERMAID_FONT_FAMILY_MONO =
  '"Mona Sans Mono", Consolas, "Courier New", Courier, Monaco, monospace';

/**
 * Inner width of the diagram figure in an article: max-w-2xl (672px) minus
 * the layout's px-4, the figure's p-4 and its 1px border.
 */
export const WIDE_MAX_WIDTH = 606;
/** Same figure on a 360px-wide phone. */
export const NARROW_MAX_WIDTH = 294;
/**
 * Container width below which the narrow render is shown. Keep in sync with
 * the @container rule in mermaid-diagram.svelte.
 */
export const NARROW_BREAKPOINT = 480;

export interface DiagramRenders {
  wide: string;
  /** Present only when the wide render would be shrunk on phones. */
  narrow?: string;
}

function renderAt(code: string, maxWidth: number, idPrefix: string) {
  const result = render(code, {
    idPrefix,
    maxWidth,
    fontFamily: MERMAID_FONT_FAMILY,
    fontFamilyMono: MERMAID_FONT_FAMILY_MONO,
  });
  return { width: result.width, svg: addPieLabelPills(result.svg) };
}

/**
 * The SVG is scaled down to fit its container, which shrinks 14px labels to
 * unreadable sizes. Laying out against the real available width keeps text
 * at its intended size; a second, narrower layout covers phones because a
 * build-time render cannot react to the viewport.
 */
export function renderDiagram(code: string, idPrefix: string): DiagramRenders {
  const wide = renderAt(code, WIDE_MAX_WIDTH, idPrefix);
  if (wide.width <= NARROW_MAX_WIDTH) return { wide: wide.svg };

  const narrow = renderAt(code, NARROW_MAX_WIDTH, `${idPrefix}-narrow`);
  return { wide: wide.svg, narrow: narrow.svg };
}

export function diagramHtml({ wide, narrow }: DiagramRenders): string {
  if (!narrow) return wide;
  return `<div class="mermaid-wide">${wide}</div><div class="mermaid-narrow">${narrow}</div>`;
}
