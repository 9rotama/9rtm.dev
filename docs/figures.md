# 記事の図

記事に載せる静的な図は HTML で書き、ビルド時にページへ埋め込む。図は Declarative Shadow DOM（`<template shadowrootmode="open">`）の中に入る。

Shadow root に入れる理由は次の 2 つ。

- 図の `<style>` が記事やサイトの UI に漏れない。
- 記事のスタイルも図に入り込まない。一方で `color`・フォント・CSS 変数は継承されるので、図の色はライト/ダークの切り替えに追従する。

## 置き場所と書き方

図の HTML は記事と同名のディレクトリに置く。

```text
contents/notes/
├── like-button.md
└── like-button/
    └── flow.html
```

記事からは標準の画像記法で参照する。記事は Markdown のまま保たれる。

```markdown
![いいねボタンを押してから集計されるまでの流れ](./like-button/flow.html "図: いいねの集計")
```

- 代替テキストは、図の内容を文章で伝えるように書く。`<figure>` の `aria-label` に入る。`/markdown/notes/*.md` を読む AI にも、この文だけが図の内容として届く。
- タイトル（`"図: ..."`）を付けると、図の下にキャプションとして表示される。
- 図は段落の中に単独で置く。文中に置くとビルドが失敗する。
- 記事ディレクトリの外を指すパス、URL、`/` から始まるパスは埋め込まない。通常の `<img>` のまま残る。

## AI に図を作らせるときのルール

次の内容をプロンプトに含める。

- ファイルは HTML の断片にする。`<html>`、`<head>`、`<body>` は書かない。
- スタイルは先頭の `<style>` 1 つにまとめる。Tailwind のクラスは図の中では効かない。
  - `class` 属性と `style` 属性は使ってよい。
  - 図のルート（`:host`）はブロック要素として表示される。
  - 図の外に出る `position: fixed` などは、図の枠の中に閉じ込められる。
- 色を固定値（`#333`、`black`、`white` など）で書かない。
  - 文字と線は `currentColor` か継承された色を使う。
  - それ以外の色はサイトの CSS 変数を使う（例: `fill: var(--color-accent)`）。
  - 使える変数: `--color-foreground`、`--color-muted`、`--color-accent`、`--color-link`、`--color-border`、`--color-border-solid`、`--color-card-background-vivid`、`--color-card-background-dark`、`--color-pre-background`、`--font-body`。
  - 背景は塗らない（透明のままにする）。
- SVG は HTML の中に `<svg>` として書く。
  - `viewBox` を付け、`<style>` でサイズを決める（例: `svg { width: 100%; height: auto; }`）。
  - 文字は `<text>` で書き、パスに変換しない。
  - SVG の属性値に `var()` を書かない。CSS 変数は `<style>` か `style` 属性で使う。
- リンク（`<a href>`）は `https://`、`http://`、`/` から始まるサイト内パスだけにする。外部リンクには `target="_blank" rel="noopener noreferrer"` が自動で付く。`target` と `rel` は書かなくてよい（書いても置き換えられる）。
- 次のものを使わない。
  - `<script>`、`<iframe>`、`<img>`、`<link>`、`<form>`、`<button>`、`<template>`、`on*` 属性
  - SVG の `<foreignObject>`、`<image>`、`<a>`、`<animate>`、`<set>`
  - CSS の `@import`、`@font-face`、`@property`
- 参照（矢印の `marker-end="url(#arrow)"`、`<use href="#id">`、CSS の `url(#id)`）は、同じ図の中の id だけにする。外部ファイルや data URL を参照しない。id は図ごとに独立しているので、ページの id と重なってもよい。

## サニタイズ

埋め込む前に [src/lib/figure/sanitize.ts](../src/lib/figure/sanitize.ts) が許可リスト方式でサニタイズする。

- 許可リストにない要素・属性を取り除く。SVG の要素は `<svg>` の中でだけ許可する。
- `<style>` と `style` 属性は [Lightning CSS](https://lightningcss.dev/) で解析して書き出し直す（[src/lib/figure/css.ts](../src/lib/figure/css.ts)）。許可していない at-rule、同じ図の中の `#id` 以外を指す `url()`、`image-set()` などのリソース読み込み、`</` を含む CSS を取り除く。
- 何か 1 つでも取り除いた場合や、HTML として解釈できない場合は、ビルドを失敗させる。エラーには取り除いた内容が並ぶので、図の側を直す。

Shadow DOM はスタイルを分ける境界であって、セキュリティの境界ではない。図の中のスクリプトはページと同じ権限で動くので、サニタイズを省かない。

許可リストは [src/lib/figure/schema.ts](../src/lib/figure/schema.ts) にある。

## 表示の仕組み

- 図は `{@html}` で出力する。Svelte がテンプレートとして解釈すると、ブラウザが取り除いた `<template>` とハイドレーションが食い違う。`{@html}` を使えばその食い違いが起きない。
- クライアント側の遷移で図を挿入すると、`shadowrootmode` は解釈されない。そこでカスタム要素 `<note-figure>`（[src/lib/figure/note-figure.ts](../src/lib/figure/note-figure.ts)）が、残った `<template>` から Shadow root を付ける。
