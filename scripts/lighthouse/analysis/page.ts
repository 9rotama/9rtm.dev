import { fileURLToPath } from "node:url";
import { build, type Rolldown } from "vite";
import type { LighthouseRecord } from "../lib/record.ts";

const appEntry = fileURLToPath(new URL("./app.ts", import.meta.url));

async function bundleApp(): Promise<string> {
  const result = (await build({
    configFile: false,
    logLevel: "silent",
    build: {
      write: false,
      minify: false,
      lib: { entry: appEntry, formats: ["es"], fileName: "app" },
    },
  })) as Rolldown.RolldownOutput[];
  const chunk = result[0].output.find((output) => output.type === "chunk");
  if (!chunk) throw new Error("Failed to bundle the analysis app.");
  return chunk.code;
}

// A JSON or script body must not contain "</script" or it would end the tag early.
const escapeScript = (source: string) =>
  source.replace(/<\/(script)/gi, "<\\/$1");

const styles = /* css */ `
.viz-root {
  color-scheme: light;
  --page: #f9f9f9;
  --surface: #ffffff;
  --text-primary: #191919;
  --text-secondary: #666666;
  --grid: #e7e7e7;
  --axis: #c2c2c2;
  --border: rgba(11, 11, 11, 0.1);
  --series-main: #257de0;
  --series-pr: #f47230;
  --good: #006c10;
  --bad: #c62828;
  --selected: #fff4d6;
  /* Rating colors follow the status palette; bands are tints so marks stay readable. */
  --rating-good: #006c10;
  --rating-average: #8a5a00;
  --rating-poor: #c62828;
  --band-good: rgba(10, 172, 35, 0.1);
  --band-average: rgba(251, 179, 21, 0.16);
  --band-poor: rgba(220, 60, 61, 0.12);
}
@media (prefers-color-scheme: dark) {
  .viz-root {
    color-scheme: dark;
    --page: #0b0b0b;
    --surface: #191919;
    --text-primary: #efefef;
    --text-secondary: #9c9c9c;
    --grid: #303030;
    --axis: #474747;
    --border: rgba(255, 255, 255, 0.1);
    --series-main: #338ced;
    --series-pr: #e76624;
    --good: #53c556;
    --bad: #eb6263;
    --selected: #2e2717;
    --rating-good: #53c556;
    --rating-average: #fbb315;
    --rating-poor: #eb6263;
    --band-good: rgba(10, 172, 35, 0.14);
    --band-average: rgba(251, 179, 21, 0.14);
    --band-poor: rgba(220, 60, 61, 0.18);
  }
}
* { box-sizing: border-box; }
body { margin: 0; }
.viz-root {
  min-height: 100vh;
  padding: 24px clamp(16px, 4vw, 48px) 64px;
  background: var(--page);
  color: var(--text-primary);
  font: 14px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif;
}
h1 { font-size: 22px; margin: 0; }
h2 { font-size: 18px; margin: 40px 0 8px; }
h3 { font-size: 14px; margin: 20px 0 8px; color: var(--text-secondary); font-weight: 600; }
h4 { font-size: 13px; margin: 12px 0 4px; }
.muted, .hint { color: var(--text-secondary); }
.hint { margin: 0 0 8px; font-size: 13px; }
.filters {
  position: sticky; top: 0; z-index: 2;
  display: flex; flex-wrap: wrap; gap: 16px; align-items: center;
  margin: 16px calc(-1 * clamp(16px, 4vw, 48px)) 0;
  padding: 12px clamp(16px, 4vw, 48px);
  background: var(--page);
  border-bottom: 1px solid var(--border);
}
select, button {
  font: inherit; color: inherit;
  background: var(--surface);
  border: 1px solid var(--border); border-radius: 6px;
  padding: 4px 10px;
}
button { cursor: pointer; }
button[aria-pressed="true"] { background: var(--text-primary); color: var(--surface); }
.segmented { display: inline-flex; }
.segmented button { border-radius: 0; margin-left: -1px; }
.segmented button:first-child { border-radius: 6px 0 0 6px; }
.segmented button:last-child { border-radius: 0 6px 6px 0; }
.legend { display: flex; gap: 16px; font-size: 13px; color: var(--text-secondary); margin-bottom: 8px; }
.key { display: inline-block; width: 16px; height: 2px; margin-right: 6px; vertical-align: middle; position: relative; }
.key.main { background: var(--series-main); }
.key.pr { background: transparent; }
.key.pr::after {
  content: ""; position: absolute; left: 4px; top: -3px; width: 8px; height: 8px;
  border: 2px solid var(--series-pr); border-radius: 50%; box-sizing: border-box;
}
.chart-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; }
.chart-card {
  margin: 0; padding: 12px; background: var(--surface);
  border: 1px solid var(--border); border-radius: 8px; overflow: hidden;
}
.chart-card figcaption { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 4px; }
.chart-title { font-weight: 600; }
.direction { margin-left: 8px; font-size: 11px; font-weight: 400; color: var(--text-secondary); }
.rating { font-size: 11px; font-weight: 600; white-space: nowrap; }
.rating.good { color: var(--rating-good); }
.rating.average { color: var(--rating-average); }
.rating.poor { color: var(--rating-poor); }
.band.good { fill: var(--band-good); }
.band.average { fill: var(--band-average); }
.band.poor { fill: var(--band-poor); }
.chart-latest { color: var(--text-secondary); font-variant-numeric: tabular-nums; }
.chart-card svg { display: block; }
.grid { stroke: var(--grid); stroke-width: 1; }
.axis { stroke: var(--axis); stroke-width: 1; }
.tick { fill: var(--text-secondary); font-size: 11px; font-variant-numeric: tabular-nums; }
.line.main { fill: none; stroke: var(--series-main); stroke-width: 2; stroke-linejoin: round; }
.dot.main { fill: var(--series-main); stroke: var(--surface); stroke-width: 2; }
.dot.pr { fill: var(--surface); stroke: var(--series-pr); stroke-width: 2; }
.selected-ring { fill: none; stroke: var(--text-primary); stroke-width: 1.5; }
.selected-label { fill: var(--text-primary); font-size: 11px; font-weight: 700; }
.crosshair { stroke: var(--axis); stroke-width: 1; }
.hover-ring { fill: none; stroke: var(--text-secondary); stroke-width: 2; }
.overlay { fill: transparent; cursor: pointer; }
.empty { color: var(--text-secondary); margin: 24px 0; text-align: center; }
#tooltip {
  position: absolute; z-index: 10; pointer-events: none;
  display: flex; flex-direction: column; gap: 2px; max-width: 320px;
  padding: 8px 10px; background: var(--surface); color: var(--text-primary);
  border: 1px solid var(--border); border-radius: 6px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12); font-size: 12px;
}
#tooltip[hidden] { display: none; }
.tooltip-value { font-size: 16px; font-variant-numeric: tabular-nums; }
.pickers { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin-bottom: 12px; }
.pickers select { max-width: 360px; }
.record-summaries { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 12px; margin-bottom: 16px; }
.record-summary {
  display: flex; gap: 12px; padding: 12px; background: var(--surface);
  border: 1px solid var(--border); border-radius: 8px;
}
.badge {
  flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%;
  background: var(--text-primary); color: var(--surface); font-weight: 700;
}
a { color: var(--series-main); }
.notice { padding: 8px 12px; border: 1px solid var(--border); border-radius: 6px; background: var(--surface); }
.compare-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 480px), 1fr)); gap: 16px; align-items: start; }
table {
  width: 100%; border-collapse: collapse; background: var(--surface);
  border: 1px solid var(--border); border-radius: 8px; overflow: hidden;
}
caption { text-align: left; font-weight: 600; padding: 0 0 6px; }
th, td { padding: 6px 10px; border-bottom: 1px solid var(--grid); text-align: left; vertical-align: top; }
thead th { color: var(--text-secondary); font-weight: 600; font-size: 12px; }
tbody th { font-weight: 500; }
.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
tr.total th, tr.total td { font-weight: 600; }
.delta.better { color: var(--good); }
.delta.worse { color: var(--bad); }
.delta.same { color: var(--text-secondary); }
.verdict { margin-left: 6px; font-size: 11px; }
.audits { padding: 12px; background: var(--surface); border: 1px solid var(--border); border-radius: 8px; }
.audits h3 { margin-top: 0; color: var(--text-primary); }
.audits ul { margin: 0; padding-left: 18px; }
.audit-group.worse h4 { color: var(--bad); }
.audit-group.better h4 { color: var(--good); }
#records-table { overflow-x: auto; }
#records-table tr.selected { background: var(--selected); }
.actions, .kind { white-space: nowrap; }
.actions button { padding: 2px 8px; margin-right: 4px; }
`;

export async function renderAnalysisPage(
  records: LighthouseRecord[],
  generatedAt = new Date(),
): Promise<string> {
  const app = await bundleApp();
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lighthouse 分析 · 9rtm.dev</title>
<style>${styles}</style>
</head>
<body>
<div class="viz-root">
  <header>
    <h1>Lighthouse 分析</h1>
    <p class="muted"><span id="summary"></span> · 生成 ${generatedAt.toLocaleString("ja-JP")}</p>
  </header>
  <div class="filters" id="filters"></div>
  <section>
    <h2>推移</h2>
    <p class="hint">グラフの点をクリックすると比較の B に、Shift+クリックすると A に設定します。値は 1 回の計測で複数回実行した結果の中央値です。</p>
    <div class="legend">
      <span><span class="key main"></span>main（main ブランチへの push・手動実行）</span>
      <span><span class="key pr"></span>PR</span>
      <span>背景色は Lighthouse の採点基準:
        <span class="rating good">● 良好</span>
        <span class="rating average">■ 要改善</span>
        <span class="rating poor">▲ 不良</span>
      </span>
    </div>
    <h3>スコア</h3>
    <div class="chart-grid" id="score-charts"></div>
    <h3>指標</h3>
    <div class="chart-grid" id="metric-charts"></div>
  </section>
  <section>
    <h2>比較</h2>
    <div id="comparison"></div>
  </section>
  <section>
    <h2>計測一覧</h2>
    <div id="records-table"></div>
  </section>
  <div id="tooltip" role="tooltip" hidden></div>
</div>
<script type="application/json" id="records">${escapeScript(JSON.stringify(records))}</script>
<script type="module">${escapeScript(app)}</script>
</body>
</html>
`;
}
