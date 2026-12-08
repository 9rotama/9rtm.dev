# 記事の SVG 図

記事に載せる静的な図は SVG で書き、ビルド時に `<svg>` 要素としてページへ埋め込む。

埋め込むことで、図の色が `currentColor` とサイトの CSS 変数を通してライト/ダークの切り替えに追従する。

## 置き場所と書き方

SVG は記事と同名のディレクトリに置く。

```text
contents/notes/
├── like-button.md
└── like-button/
    └── flow.svg
```

記事からは標準の画像記法で参照する。

```markdown
![いいねボタンを押してから集計されるまでの流れ](./like-button/flow.svg "図: いいねの集計")
```

- 代替テキストは、図の内容を文章で伝えるように書く。`role="img"` と `aria-label` に入る。`/markdown/notes/*.md` を読む AI にも、この文だけが図の内容として届く。
- タイトル（`"図: ..."`）を付けると図の下にキャプションとして表示される。
- 段落の中に単独で置いた画像だけが `<figure>` になる。文中に置くとインラインの `<svg>` になる。
- 記事ディレクトリの外を指すパス、URL、`/` から始まるパスは埋め込まず、通常の `<img>` のまま残す。

## AI に図を作らせるときのルール

次の内容をプロンプトに含める。

- ルート要素は `<svg>` 1 つにし、`viewBox` を必ず付ける。`width` と `height` は付けなくてよい（表示幅は記事の幅に合わせる）。
- 色を固定値（`#333`、`black`、`white` など）で書かない。
  - 線と文字は `currentColor` を使う。
  - それ以外の色はサイトの CSS 変数を `style` 属性で使う（例: `style="fill: var(--color-accent)"`）。
  - 使える変数: `--color-foreground`、`--color-muted`、`--color-accent`、`--color-link`、`--color-border`、`--color-border-solid`、`--color-card-background-vivid`、`--color-card-background-dark`、`--color-pre-background`。
  - 背景は塗らない（透明のままにする）。
- 文字は `<text>` で書き、`style="font-family: var(--font-body)"` を使う。文字をパスに変換しない。
- CSS 変数は属性値（`fill="var(...)"`）ではなく `style` 属性に書く。属性値での `var()` はブラウザによって効かない。
- アニメーションを入れない（`<animate>`、`<set>`、CSS の `animation` / `transition`）。
- `<style>`、`<script>`、`<foreignObject>`、`<image>`、`<a>`、`class` 属性、`on*` 属性を使わない。
- 参照（矢印の `marker-end="url(#arrow)"`、`<use href="#id">` など）は同じ SVG 内の id だけにする。外部ファイルや data URL を参照しない。

## サニタイズ

埋め込み前に [src/lib/svg-diagram/sanitize.ts](../src/lib/svg-diagram/sanitize.ts) が許可リスト方式でサニタイズする。

- 許可リストにない要素・属性・`style` のプロパティ、同一 SVG 内の `#id` 以外を指す `href` / `url()` を取り除く。
- id には図ごとのプレフィックスを付け、`href="#..."` と `url(#...)` の参照も合わせて書き換える。
- 何か 1 つでも取り除いた場合や、SVG として解釈できない場合は、ビルドを失敗させる。エラーには取り除いた内容が並ぶので、SVG 側を直す。

許可リストは [src/lib/svg-diagram/schema.ts](../src/lib/svg-diagram/schema.ts) にある。
