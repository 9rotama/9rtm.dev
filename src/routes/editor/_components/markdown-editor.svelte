<script lang="ts">
  import { indentWithTab } from "@codemirror/commands";
  import { markdown } from "@codemirror/lang-markdown";
  import { yamlFrontmatter } from "@codemirror/lang-yaml";
  import { LanguageDescription } from "@codemirror/language";
  import { languages } from "@codemirror/language-data";
  import { openSearchPanel, search, searchKeymap } from "@codemirror/search";
  import { EditorState } from "@codemirror/state";
  import {
    dropCursor,
    EditorView,
    keymap,
    lineNumbers,
  } from "@codemirror/view";
  import { minimalSetup } from "codemirror";
  import { onMount } from "svelte";
  import { blogEditorTheme } from "../_lib/codemirror-theme.ts";

  type Props = {
    /** Read once on mount; recreate the component to open another note. */
    initialSource: string;
    onChange: (source: string) => void;
    /** Called for dropped or pasted files, with the offset to insert at. */
    onFiles: (files: File[], at: number) => void;
  };

  const { initialSource, onChange, onFiles }: Props = $props();

  let container: HTMLDivElement;
  let view: EditorView | undefined;

  // language-data に Svelte と SVG が無いので、近い言語で代わりに色を付ける
  const fenceAliases: Record<string, string> = { svelte: "html", svg: "xml" };

  const searchPhrases = {
    Find: "検索",
    Replace: "置換",
    next: "次へ",
    previous: "前へ",
    all: "すべて選択",
    "match case": "大文字と小文字を区別",
    regexp: "正規表現",
    "by word": "単語単位",
    replace: "置換",
    "replace all": "すべて置換",
    close: "閉じる",
    "current match": "現在の一致",
    "on line": "行番号",
    "replaced match on line $": "$ 行目の一致を置換しました",
    "replaced $ matches": "$ 件を置換しました",
    "Go to line": "移動先の行",
    go: "移動",
  };

  function fenceLanguage(info: string) {
    // ```ts:src/foo.ts のようにファイル名が続く記法があるので、コロンより前だけを言語名として見る
    const name = info.split(":")[0].trim().toLowerCase();
    return LanguageDescription.matchLanguageName(
      languages,
      fenceAliases[name] ?? name,
      false,
    );
  }

  function filesOf(transfer: DataTransfer | null): File[] {
    return transfer ? [...transfer.files] : [];
  }

  onMount(() => {
    view = new EditorView({
      parent: container,
      doc: initialSource,
      extensions: [
        minimalSetup,
        lineNumbers(),
        dropCursor(),
        search({ top: true }),
        EditorState.phrases.of(searchPhrases),
        // Tab でインデントする。キーボードだけで編集欄から出るときは Esc の後に Tab を押す
        keymap.of([...searchKeymap, indentWithTab]),
        EditorView.lineWrapping,
        yamlFrontmatter({
          content: markdown({ codeLanguages: fenceLanguage }),
        }),
        blogEditorTheme,
        EditorView.contentAttributes.of({
          "aria-label": "本文（Markdown）",
          spellcheck: "false",
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) onChange(update.state.doc.toString());
        }),
        EditorView.domEventHandlers({
          drop(event, editor) {
            const files = filesOf(event.dataTransfer);
            if (files.length === 0) return false;
            event.preventDefault();
            const at =
              editor.posAtCoords({ x: event.clientX, y: event.clientY }) ??
              editor.state.selection.main.head;
            onFiles(files, at);
            return true;
          },
          paste(event, editor) {
            const files = filesOf(event.clipboardData);
            if (files.length === 0) return false;
            event.preventDefault();
            onFiles(files, editor.state.selection.main.head);
            return true;
          },
        }),
      ],
    });
    return () => view?.destroy();
  });

  /** Inserts `text` as its own block at `at`, padding it with blank lines. */
  export function insertBlock(at: number, text: string) {
    if (!view) return;
    const { doc } = view.state;
    const line = doc.lineAt(at);
    // 行の途中に落とされても段落を割らないよう、その行の末尾に置く
    const pos = line.text.trim() === "" ? line.from : line.to;
    const before =
      pos === 0 || doc.sliceString(pos - 1, pos) === "\n" ? "" : "\n";
    const insert = `${before}\n${text}\n`;
    view.dispatch({
      changes: { from: pos, insert },
      selection: { anchor: pos + insert.length },
    });
  }

  /** Replaces the first occurrence of `search`; returns false if it is gone. */
  export function replaceText(search: string, replacement: string): boolean {
    if (!view) return false;
    const from = view.state.doc.toString().indexOf(search);
    if (from === -1) return false;
    view.dispatch({
      changes: { from, to: from + search.length, insert: replacement },
    });
    return true;
  }

  /** Swaps the whole document, e.g. after reloading the note from disk. */
  export function setSource(source: string) {
    if (!view) return;
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: source },
    });
  }

  export function openSearch() {
    if (view) openSearchPanel(view);
  }

  export function focus() {
    view?.focus();
  }
</script>

<div bind:this={container} class="h-full min-h-0"></div>

<style>
  /* CodeMirror のテーマには @property を書けないので、ここで登録する */
  @property --search-button-from {
    syntax: "<color>";
    inherits: false;
    initial-value: transparent;
  }
  @property --search-button-to {
    syntax: "<color>";
    inherits: false;
    initial-value: transparent;
  }
</style>
