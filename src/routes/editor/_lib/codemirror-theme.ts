import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorView } from "@codemirror/view";
import { tags } from "@lezer/highlight";

// app.css の --theme-* を参照する。:root.dark で値が切り替わるので、ライト用とダーク用のテーマを分けて持たない
const color = (name: string) => `var(--theme-${name})`;

// フェンス内のコードは記事ページの shiki（github-light / github-dark）と同じ色にそろえる。
// --theme-* には構文用の色が無いので、ここで light と dark の組を持つ
const codePalette = {
  keyword: ["#cf222e", "#ff7b72"],
  string: ["#0a3069", "#a5d6ff"],
  constant: ["#0550ae", "#79c0ff"],
  function: ["#8250df", "#d2a8ff"],
  property: ["#953800", "#ffa657"],
  tag: ["#116329", "#7ee787"],
  comment: ["#6e7781", "#8b949e"],
} as const;

const codeVars = (scheme: 0 | 1) =>
  Object.fromEntries(
    Object.entries(codePalette).map(([name, pair]) => [
      `--code-${name}`,
      pair[scheme],
    ]),
  );

const code = (name: keyof typeof codePalette) => `var(--code-${name})`;

const focusRing = {
  outline: `2px solid ${color("accent")}`,
  outlineOffset: "2px",
};

const transition = (...properties: string[]) => ({
  transitionProperty: properties.join(", "),
  transitionDuration: "var(--default-transition-duration)",
  transitionTimingFunction: "var(--default-transition-timing-function)",
});

// background-image は transition で補間されない。markdown-editor.svelte の @property で
// 型を付けた変数の方を変化させる
const searchButtonGradient =
  "linear-gradient(to bottom in oklab, var(--search-button-from), var(--search-button-to))";

const checkIcon = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
)}")`;

const editorTheme = EditorView.theme({
  "&": {
    ...codeVars(0),
    height: "100%",
    color: color("foreground"),
    backgroundColor: "transparent",
    fontSize: "0.875rem",
  },
  ".cm-scroller": {
    fontFamily: "var(--font-code)",
    fontFeatureSettings: "var(--font-code--font-feature-settings)",
    lineHeight: "1.75",
    overscrollBehavior: "contain",
  },
  ".cm-content": {
    padding: "1.5rem 0 40dvh",
    caretColor: color("accent"),
  },
  ".cm-line": { padding: "0 1.5rem 0 0.75rem" },
  ".cm-gutters": {
    color: color("muted"),
    backgroundColor: color("background"),
    border: "none",
  },
  ".cm-lineNumbers .cm-gutterElement": {
    minWidth: "3rem",
    padding: "0 0.5rem 0 0.75rem",
    fontVariantNumeric: "tabular-nums",
  },
  ".cm-panels": {
    color: color("foreground"),
    backgroundColor: color("background"),
  },
  ".cm-panels-top": {
    borderBottom: `1px solid color-mix(in oklab, ${color("border")} 50%, transparent)`,
  },
  ".cm-panel.cm-search": {
    padding: "0.5rem 2.5rem 0.5rem 1rem",
    fontFamily: "var(--font-body)",
    "& input, & button, & label": {
      margin: "0.25rem 0.5rem 0.25rem 0",
      verticalAlign: "middle",
    },
    "& label": {
      display: "inline-flex",
      alignItems: "center",
      minHeight: "1.5rem",
      color: color("muted"),
      fontSize: "0.75rem",
      cursor: "pointer",
      ...transition("color"),
    },
    "& label:hover": { color: color("foreground") },
    "& input[type=checkbox]": {
      appearance: "none",
      display: "inline-grid",
      placeContent: "center",
      flexShrink: "0",
      width: "1rem",
      height: "1rem",
      margin: "0 0.375rem 0 0",
      backgroundColor: color("background"),
      border: `1px solid ${color("border-solid")}`,
      borderRadius: "0.25rem",
      cursor: "pointer",
      ...transition("background-color", "border-color"),
    },
    "& input[type=checkbox]::before": {
      content: "''",
      width: "0.75rem",
      height: "0.75rem",
      backgroundColor: color("foreground"),
      mask: `${checkIcon} no-repeat center / contain`,
      opacity: "0",
      ...transition("opacity"),
    },
    "& label:hover input[type=checkbox]": { borderColor: color("muted") },
    "& input[type=checkbox]:checked": {
      backgroundColor: `color-mix(in oklab, ${color("accent")} 30%, ${color("background")})`,
      borderColor: color("accent"),
    },
    "& input[type=checkbox]:checked::before": { opacity: "1" },
    "& [name=close]": {
      top: "0.875rem",
      right: "0.5rem",
      width: "1.5rem",
      height: "1.5rem",
      margin: "0",
      borderRadius: "9999px",
      color: color("muted"),
      fontSize: "1rem",
      lineHeight: "1",
      cursor: "pointer",
      ...transition("color"),
    },
    "& [name=close]:hover": { color: color("foreground") },
    "& :is(input, button):focus-visible": focusRing,
  },
  // 寸法と配色は new-note-dialog.svelte の入力欄にそろえる
  ".cm-textfield": {
    minHeight: "1.75rem",
    padding: "0 0.625rem",
    color: color("foreground"),
    backgroundColor: color("background"),
    border: `1px solid ${color("border-solid")}`,
    borderRadius: "0.5rem",
    fontFamily: "var(--font-code)",
    fontSize: "0.75rem",
    "&::placeholder": { color: color("muted"), opacity: "1" },
  },
  // パネルの DOM は CodeMirror が作るので、button.ts の buttonClass を渡せない。同じ見た目をここで書く
  ".cm-button": {
    minHeight: "1.75rem",
    padding: "0 0.625rem",
    color: color("muted"),
    backgroundColor: "transparent",
    "--search-button-from": color("card-background-vivid-light"),
    "--search-button-to": color("card-background-dark"),
    backgroundImage: searchButtonGradient,
    border: `1px solid ${color("border")}`,
    borderRadius: "9999px",
    boxShadow: `0 3px 2px 0 color-mix(in oklab, ${color("shadow")} 30%, transparent)`,
    fontSize: "0.75rem",
    cursor: "pointer",
    ...transition("color", "--search-button-from", "--search-button-to"),
    "&:hover, &:active": {
      color: color("foreground"),
      "--search-button-from": color("card-background-dark"),
      "--search-button-to": color("card-background-vivid-light"),
      backgroundImage: searchButtonGradient,
    },
  },
  "@media (forced-colors: active)": {
    ".cm-panel.cm-search input[type=checkbox]::before": {
      backgroundColor: "CanvasText",
    },
  },
  ".cm-searchMatch": {
    backgroundColor: `color-mix(in oklch, ${color("accent")} 25%, transparent)`,
  },
  ".cm-searchMatch-selected": {
    backgroundColor: `color-mix(in oklch, ${color("accent")} 55%, transparent)`,
  },
  ":root.dark &": codeVars(1),
  "&.cm-focused": { outline: "none" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: color("accent") },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
    {
      backgroundColor: `color-mix(in oklch, ${color("selection-background")} 35%, transparent)`,
    },
  ".cm-activeLine": {
    backgroundColor: `color-mix(in oklch, ${color("active-lighting")} 45%, transparent)`,
  },
});

const markdownHighlight = HighlightStyle.define([
  {
    tag: tags.heading,
    color: color("heading-foreground"),
    fontWeight: "700",
  },
  { tag: tags.strong, fontWeight: "700" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
  { tag: [tags.link, tags.url], color: color("link") },
  { tag: tags.monospace, color: color("code-foreground") },
  { tag: tags.quote, color: color("muted") },
  {
    tag: [tags.processingInstruction, tags.meta, tags.contentSeparator],
    color: color("muted"),
  },
  { tag: tags.comment, color: code("comment"), fontStyle: "italic" },
  { tag: [tags.keyword, tags.operatorKeyword], color: code("keyword") },
  {
    tag: [tags.string, tags.special(tags.string), tags.regexp],
    color: code("string"),
  },
  {
    tag: [tags.number, tags.bool, tags.null, tags.atom, tags.attributeName],
    color: code("constant"),
  },
  {
    tag: [
      tags.function(tags.variableName),
      tags.function(tags.propertyName),
      tags.typeName,
      tags.className,
    ],
    color: code("function"),
  },
  { tag: tags.definition(tags.propertyName), color: code("property") },
  { tag: [tags.angleBracket, tags.tagName], color: code("tag") },
]);

export const blogEditorTheme = [
  editorTheme,
  syntaxHighlighting(markdownHighlight),
];
