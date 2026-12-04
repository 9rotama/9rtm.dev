# Lighthouse の計測履歴と分析

## 履歴の貯め方

`.github/workflows/lighthouse.yml` は、PR・main への push・手動実行のたびに Lighthouse を計測する。
計測後、`scripts/lighthouse/record.ts` がページごとの要約（スコア、指標、失敗した audit、リソース別の転送量）を 1 つの JSON にまとめる。
workflow はその JSON を `lighthouse-data` ブランチの `records/` に commit する。

- Actions の artifact は 14 日で消えるが、`lighthouse-data` ブランチの record は消えない。
- fork からの PR は書き込み権限がないため記録しない。
- `lighthouse-data` は main と履歴を共有しない孤立ブランチで、record 以外のファイルは置かない。

## PR コメントの main との比較

`scripts/lighthouse/summary.ts` は、PR コメントの各値に main からの変化を併記する（例: `77 (🔴 −5)`）。

- 比較相手は、PR の base commit で計測した main の record。無ければ main の最新の record を使い、その旨をコメントに書く。
- main への push では、push 前の commit で計測した record と比べる。
- 判定は分析ページと同じで、1% 未満の変化と表示精度で 0 になる変化は省く。
- `lighthouse-data` を読めないときは、比較なしでコメントを出す。

## 分析ページの作り方

```sh
pnpm lighthouse:analyze
```

このコマンドは、次の処理を順に自動で行う。

1. `origin` から `lighthouse-data` ブランチを fetch し、全 record を読む。
2. ブランチがまだ無いときは、期限内の `lighthouse-reports` artifact をダウンロードして record に変換する。変換結果は `.lighthouse-analysis/artifact-records/` にキャッシュし、次回からは新しい artifact だけをダウンロードする。
3. record を埋め込んだ HTML を `.lighthouse-analysis/index.html` に書き出し、ブラウザで開く。

ページでは次のことができる。

- ページを選び、スコアと指標の推移をグラフで見る。main の計測は線、PR の計測は白抜きの点で表示する。
- 任意の 2 回（A と B）を選び、スコア・指標・リソース別転送量の差と、新たに失敗した audit・解消した audit を比べる。グラフの点をクリックすると B、Shift+クリックすると A に設定される。

| オプション             | 動作                                   |
| ---------------------- | -------------------------------------- |
| `--no-open`            | ブラウザで開かない                     |
| `--dir <ディレクトリ>` | ブランチの代わりに手元の record を読む |
| `--out <パス>`         | HTML の書き出し先を変える              |

## artifact からの取り込み

`pnpm lighthouse:backfill <出力ディレクトリ>` は、期限内の `lighthouse-reports` artifact を record に変換して出力ディレクトリに書き出す。
書き出した record を `lighthouse-data` ブランチの `records/` に commit すると、14 日を過ぎても履歴に残る。
