# プレビュー環境

PRごとに [Workers Previews](https://developers.cloudflare.com/workers/previews/)（open beta）でプレビューURLを発行する。

## 仕組み

- Workers Buildsの Preview command は `pnpm exec wrangler preview`
- プレビューURLは `<ブランチ名>-9rtm-dev.9rotama.workers.dev`（本番の `workers.dev` URLは無効のまま）
- バインディング名・secret名は本番と同じにし、接続先・値だけを差し替える

## 環境変数・バインディング

| 種類                               | 設定場所                                                          |
| ---------------------------------- | ----------------------------------------------------------------- |
| Secrets (platform.env)             | `wrangler preview base-config secret put <KEY>`（本番とは別管理） |
| Variables ($env/static)            | `.env.production`（ビルドは本番と共通）                           |
| D1・Rate Limitなどのバインディング | `wrangler.jsonc` の `previews` ブロック                           |

## D1

- プレビューは `9rtm-dev-db-preview` を `_9rtm_dev_db` として使う
- マイグレーションは `pnpm db:migrate:preview`
  - `wrangler d1 migrations` は `previews` 内のDBを参照できないため、専用の `wrangler.preview-db.jsonc` を使う
