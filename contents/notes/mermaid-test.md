---
title: mermaid 表示テスト
emoji: "🧱"
published_at: 2026-12-09
published: false
tags: [test]
---

mermaid コードブロックの表示確認用の記事。`published: false` なので本番には出ない。dev サーバーでは `/notes?unpublished=1` を開くと一覧に出る（`?unpublished=0` で戻す）。

## flowchart

```mermaid
flowchart LR
  A[記事のMarkdown] --> B{lang は mermaid?}
  B -->|yes| C[pele render]
  B -->|no| D[Shiki]
  subgraph build [ビルド時]
    C --> E[(SVG)]
  end
  E --> F([ページに埋め込み])
```

## sequence

```mermaid
sequenceDiagram
  participant U as Browser
  participant W as Worker
  U->>W: GET /notes/foo
  W-->>U: HTML + inline SVG
  Note over U,W: クライアント JS 不要
```

## pie

```mermaid
pie title 言語の内訳
  "TypeScript": 38
  "Svelte": 24
  "CSS": 12
  "Markdown": 10
  "Shell": 7
  "YAML": 5
  "HTML": 4
  "その他": 3
```

## class

```mermaid
classDiagram
  class Note {
    +string title
    +Date publishedAt
    +render() string
  }
  class Tag
  Note "1" --> "*" Tag
```

## xychart

```mermaid
xychart
  title "月別の記事数"
  x-axis ["1月", "2月", "3月", "4月", "5月", "6月"]
  y-axis "本数" 0 --> 6
  bar [1, 3, 2, 5, 4, 2]
```

## state

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Published: published: true
  Published --> Draft: 取り下げ
  Published --> [*]
```

## gantt

```mermaid
gantt
  title リリース計画
  dateFormat YYYY-MM-DD
  section 実装
    pele 導入      :done, a1, 2026-12-01, 3d
    スタイル調整   :active, a2, after a1, 4d
  section 公開
    記事を書く     :a3, after a2, 3d
```

## er

```mermaid
erDiagram
  NOTE ||--o{ TAG : has
  NOTE {
    string slug
    string title
  }
  TAG {
    string name
  }
```
