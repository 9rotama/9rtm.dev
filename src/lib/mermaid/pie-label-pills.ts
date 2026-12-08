// pele exposes no text background, and CSS cannot draw one behind SVG text,
// so pill-shaped rects are inserted next to each in-slice label.

const FONT_SIZE = 14;
const PADDING_X = 6;
const HEIGHT = 20;
// pele puts the baseline 0.35em below the visual center of the label.
const BASELINE_OFFSET = FONT_SIZE * 0.35;

function estimateWidth(text: string): number {
  let em = 0;
  for (const ch of text) {
    if (/[0-9]/.test(ch)) em += 0.6;
    else if (ch === "%") em += 0.85;
    else if (ch === ".") em += 0.3;
    else em += 0.6;
  }
  return em * FONT_SIZE;
}

// In-slice labels are the group pele fills with the background color; labels
// pushed outside small slices live in a second group without a fill.
const IN_SLICE_GROUP =
  /(<g class="pele-slice-labels"[^>]*fill="var\(--_bg\)"[^>]*>)([\s\S]*?)(<\/g>)/;
const LABEL = /<text x="([-\d.]+)" y="([-\d.]+)">([^<]*)<\/text>/g;

export function addPieLabelPills(svg: string): string {
  return svg.replace(IN_SLICE_GROUP, (_, open, body, close) => {
    const withPills = body.replace(
      LABEL,
      (label: string, x: string, y: string, text: string) => {
        const width = estimateWidth(text) + PADDING_X * 2;
        const cx = Number(x);
        const cy = Number(y) - BASELINE_OFFSET;
        const rect = `<rect class="mermaid-slice-label-pill" x="${(cx - width / 2).toFixed(2)}" y="${(cy - HEIGHT / 2).toFixed(2)}" width="${width.toFixed(2)}" height="${HEIGHT}" rx="${HEIGHT / 2}"/>`;
        return rect + label;
      },
    );
    return open + withPills + close;
  });
}
