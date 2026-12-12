# ブログメディアの管理

ブログ記事の画像と動画は、Cloudflare R2の `9rtm-dev-media` バケットへアップロードし、`https://media.9rtm.dev` から配信する。

配信用ファイルはGitに追加せず、編集可能な原本は別の場所へバックアップする。

## R2を初期構築する

CloudflareアカウントでWranglerにログインし、R2バケットを作成する。

```bash
pnpm wrangler login
pnpm wrangler r2 bucket create 9rtm-dev-media
```

Cloudflare Dashboardで `9rtm-dev-media` バケットを開き、Custom Domainとして `media.9rtm.dev` を接続する。

Custom DomainがActiveになったら、Public Development URL（`r2.dev`）を無効にする。

この構築はプロジェクト全体で一度だけ行い、新しい開発環境を作るたびにバケットを作り直さない。

## 新しい開発環境を準備する

依存関係をインストールし、メディアをアップロードするCloudflareアカウントでWranglerにログインする。

```bash
pnpm install --frozen-lockfile
pnpm wrangler login
pnpm wrangler whoami
```

`whoami` で対象のCloudflareアカウントへログインできていることを確認する。

## エディタで追加する

`pnpm dev` を起動し、`http://localhost:5173/editor` を開く。記事を選び、本文へ画像や動画をドロップするか `⌘V` で貼り付ける。

アップロードが終わると、ドロップした位置に貼り付け用のスニペットが入る。エディタの詳細は [記事エディタ](./note-editor.md) を参照する。

## GUIで追加する

次のコマンドでローカルのアップロード画面を起動する。ブラウザが自動で開く。

```bash
pnpm media:gui
```

画面で記事を選び、画像や動画をドロップする。クリックしてファイルを選ぶか、`⌘V` でクリップボードの画像を貼り付けてもよい。

アップロードが終わると、貼り付け用のスニペットがクリップボードへコピーされる。動画の表示幅と表示高さは、動画ファイルから自動で読み取る。

記事の一覧は、更新日時が新しい順に並ぶ。

## 画像を追加する

記事のslug、画像ファイル、必要なら代替テキストを指定する。`--alt` を省略すると `![](URL)` を出力する。

```bash
pnpm media:upload -- --slug like-button --alt "いいねボタンの操作" ./like-button.webp
```

コマンドが出力したMarkdownを記事へ貼り付ける。

```markdown
![いいねボタンの操作](https://media.9rtm.dev/notes/like-button/like-button-84d23147a2cb.webp)
```

## 動画を追加する

記事のslug、表示幅、表示高さ、動画ファイルを指定する。

```bash
pnpm media:upload -- --slug like-button --width 1020 --height 720 ./like-button-cap.webm
```

コマンドが出力したHTMLを記事へ貼り付ける。

```html
<video
  src="https://media.9rtm.dev/notes/like-button/like-button-cap-84d23147a2cb.webm"
  width="1020"
  height="720"
  autoplay
  loop
  muted
  controls
  playsinline
></video>
```

## アップロード内容を事前確認する

`--dry-run` を付けると、R2へアップロードせずにURLと貼り付け用スニペットを確認できる。

```bash
pnpm media:upload -- --slug like-button --alt "いいねボタンの操作" --dry-run ./like-button.webp
```

## メディアを差し替える

変更後のファイルを `media:upload` でアップロードし、記事内のURLを新しいURLへ置き換える。

ファイルの内容が変わると内容ハッシュを含む別のURLが生成されるため、既存のR2オブジェクトは上書きされない。

## 表示を確認する

ローカルプレビューで代替テキスト、画像表示、動画再生を確認する。

記事とStorybookに記載されたR2 URLをまとめて検証する場合は、次のコマンドを実行する。

```bash
pnpm media:verify
```

`media:verify` は外部ネットワークへ接続するため、CIでは実行しない。
