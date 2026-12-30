/**
 * Allowlists for figure HTML. Names are real HTML / SVG attribute names
 * (kebab-case or SVG camelCase), not hast property names.
 */

/** HTML elements allowed outside of `<svg>`. */
export const HTML_ELEMENTS = new Set([
  "div",
  "span",
  "p",
  "br",
  "hr",
  "ul",
  "ol",
  "li",
  "dl",
  "dt",
  "dd",
  "table",
  "caption",
  "colgroup",
  "col",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "strong",
  "em",
  "b",
  "i",
  "s",
  "u",
  "small",
  "sub",
  "sup",
  "mark",
  "code",
  "kbd",
  "pre",
  "blockquote",
  "q",
  "abbr",
  "time",
  "a",
  "svg",
]);

/** SVG elements allowed inside `<svg>`. */
export const SVG_ELEMENTS = new Set([
  "svg",
  "g",
  "defs",
  "symbol",
  "use",
  "title",
  "desc",
  "path",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "text",
  "tspan",
  "textPath",
  "linearGradient",
  "radialGradient",
  "stop",
  "clipPath",
  "mask",
  "marker",
  "pattern",
  "filter",
  "feBlend",
  "feColorMatrix",
  "feComposite",
  "feDropShadow",
  "feFlood",
  "feGaussianBlur",
  "feMerge",
  "feMergeNode",
  "feMorphology",
  "feOffset",
]);

/**
 * Elements dropped without reporting an issue: editor noise that carries no
 * rendering or script semantics.
 */
export const SILENTLY_DROPPED_ELEMENTS = new Set(["metadata"]);

/** Attributes allowed on every element, HTML or SVG. */
export const GLOBAL_ATTRIBUTES = new Set([
  "id",
  "class",
  "style",
  "lang",
  "dir",
  "title",
  "role",
  "aria-label",
  "aria-hidden",
  "aria-labelledby",
  "aria-describedby",
]);

/** Extra attributes for specific HTML elements. */
export const HTML_ELEMENT_ATTRIBUTES: Record<string, ReadonlySet<string>> = {
  a: new Set(["href"]),
  ol: new Set(["start", "reversed"]),
  col: new Set(["span"]),
  colgroup: new Set(["span"]),
  th: new Set(["colspan", "rowspan", "scope", "headers", "abbr"]),
  td: new Set(["colspan", "rowspan", "headers"]),
  time: new Set(["datetime"]),
};

/**
 * `<a>` attributes the plugin owns. Authors (and AI) often add them by
 * habit, so they are replaced rather than reported.
 */
export const MANAGED_LINK_ATTRIBUTES = new Set(["target", "rel"]);

/** SVG presentation attributes; their values may carry `url(#id)`. */
export const SVG_PRESENTATION = new Set([
  "alignment-baseline",
  "clip-path",
  "clip-rule",
  "color",
  "display",
  "dominant-baseline",
  "fill",
  "fill-opacity",
  "fill-rule",
  "filter",
  "flood-color",
  "flood-opacity",
  "font-family",
  "font-size",
  "font-style",
  "font-variant",
  "font-weight",
  "letter-spacing",
  "marker-end",
  "marker-mid",
  "marker-start",
  "mask",
  "opacity",
  "paint-order",
  "shape-rendering",
  "stop-color",
  "stop-opacity",
  "stroke",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-opacity",
  "stroke-width",
  "text-anchor",
  "text-decoration",
  "text-rendering",
  "vector-effect",
  "visibility",
  "word-spacing",
  "writing-mode",
]);

export const SVG_ATTRIBUTES = new Set([
  ...SVG_PRESENTATION,
  "transform",
  "href",
  "xlink:href",
  "xml:space",
  // geometry
  "viewBox",
  "preserveAspectRatio",
  "x",
  "y",
  "x1",
  "y1",
  "x2",
  "y2",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "fx",
  "fy",
  "fr",
  "width",
  "height",
  "d",
  "points",
  "pathLength",
  // text
  "dx",
  "dy",
  "rotate",
  "textLength",
  "lengthAdjust",
  "startOffset",
  "method",
  "spacing",
  "side",
  // paint servers / containers
  "offset",
  "gradientUnits",
  "gradientTransform",
  "spreadMethod",
  "clipPathUnits",
  "maskUnits",
  "maskContentUnits",
  "markerUnits",
  "markerWidth",
  "markerHeight",
  "refX",
  "refY",
  "orient",
  "patternUnits",
  "patternContentUnits",
  "patternTransform",
  // filters
  "filterUnits",
  "primitiveUnits",
  "in",
  "in2",
  "result",
  "mode",
  "operator",
  "k1",
  "k2",
  "k3",
  "k4",
  "type",
  "values",
  "stdDeviation",
  "edgeMode",
  "radius",
]);

/**
 * Attributes dropped without reporting an issue: namespace declarations are
 * meaningless in HTML-parsed SVG.
 */
export const SILENTLY_DROPPED_ATTRIBUTES = new Set([
  "xmlns",
  "xmlns:xlink",
  "version",
  "baseProfile",
]);

/**
 * Lightning CSS rule types allowed in a figure stylesheet. Everything that
 * loads resources (`@import`, `@font-face`) or registers something outside
 * the shadow tree (`@property`, `@counter-style`, ...) is left out.
 */
export const ALLOWED_CSS_RULES = new Set([
  "style",
  "media",
  "supports",
  "container",
  "layer-block",
  "layer-statement",
  "keyframes",
  "scope",
  "starting-style",
  "nesting",
  "nested-declarations",
]);

export const FRAGMENT_ID = /^[A-Za-z_][\w.-]*$/;
export const HREF_FRAGMENT = /^#[A-Za-z_][\w.-]*$/;
