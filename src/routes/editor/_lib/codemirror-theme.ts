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
  ".cm-line": { padding: "0 1.5rem" },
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
