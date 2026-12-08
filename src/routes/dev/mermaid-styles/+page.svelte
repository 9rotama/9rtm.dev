<script lang="ts">
  import { render } from "pele";
  import { addPieLabelPills } from "../../../lib/mermaid/pie-label-pills.ts";
  import MermaidDiagram from "../../../components/mdsvex/mermaid-diagram.svelte";

  const fontFamily =
    '"Mona Sans", "Helvetica Neue", Arial, "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", Meiryo, sans-serif';

  const sources = {
    flowchart: `flowchart LR
  A[記事のMarkdown] --> B{lang は mermaid?}
  B -->|yes| C[pele render]
  B -->|no| D[Shiki]
  subgraph build [ビルド時]
    C --> E[(SVG)]
  end
  E --> F([ページに埋め込み])`,
    sequence: `sequenceDiagram
  participant U as Browser
  participant W as Worker
  U->>W: GET /notes/foo
  W-->>U: HTML + inline SVG
  Note over U,W: クライアント JS 不要`,
    pie: `pie title 言語の内訳
  "TypeScript": 38
  "Svelte": 24
  "CSS": 12
  "Markdown": 10
  "Shell": 7
  "YAML": 5
  "HTML": 4
  "その他": 3`,
    class: `classDiagram
  class Note {
    +string title
    +Date publishedAt
    +render() string
  }
  class Tag
  Note "1" --> "*" Tag`,
    xychart: `xychart
  title "月別の記事数"
  x-axis ["1月", "2月", "3月", "4月", "5月", "6月"]
  y-axis "本数" 0 --> 6
  bar [1, 3, 2, 5, 4, 2]`,
  };

  const rendered = Object.entries(sources).map(([name, source]) => ({
    name,
    svg: addPieLabelPills(
      render(source, { idPrefix: `preview-${name}`, fontFamily }).svg,
    ),
  }));
</script>

<div class="mx-auto max-w-3xl px-6 pt-10 pb-32">
  <h1 class="mb-2 text-xl font-bold">mermaid style preview</h1>
  <p class="text-muted mb-6 text-sm">
    一時的な確認ページ（dev のみ）。ライト/ダークは下のナビのボタンで切り替え。
  </p>

  {#each rendered as d (d.name)}
    <MermaidDiagram>
      <!-- eslint-disable-next-line svelte/no-at-html-tags -->
      {@html d.svg}
    </MermaidDiagram>
  {/each}
</div>
