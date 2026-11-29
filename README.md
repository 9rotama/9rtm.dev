# 9rtm.dev

個人サイト・ブログ

## stack

| 項目                  | 名前                                          |
| --------------------- | --------------------------------------------- |
| フレームワーク        | [sveltekit](https://svelte.dev/docs/kit)      |
| markdown preprocessor | [mdsvex](https://mdsvex.pngwn.io/)            |
| 3D                    | [threlte](https://threlte.xyz/)               |
| ホスティング          | [cf workers](https://workers.cloudflare.com/) |

## environment variables

| Environment  | Secrets (platform.env)              | Variables ($env/static) |
| ------------ | ----------------------------------- | ----------------------- |
| Production   | wrangler secret                     | .env.production         |
| Preview      | wrangler preview base-config secret | .env.production         |
| wrangler dev | .dev.vars                           | .env.local              |
| vite dev     | -                                   | .env.local              |

## preview

PRごとに [Workers Previews](https://developers.cloudflare.com/workers/previews/) でプレビューURLを発行する。

- Workers Buildsの Preview command は `npx wrangler preview --env preview`
- `wrangler.jsonc` の `env.preview` でバインディングの接続先だけを差し替える（名前は本番と同じ）
  - D1: `9rtm-dev-db-preview`（`pnpm db:migrate:preview` でマイグレーション）
- secretは `wrangler preview base-config secret put <KEY>` で設定する（本番のsecretとは別管理）
