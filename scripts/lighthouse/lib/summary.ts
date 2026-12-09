import {
  judge,
  metricSeries,
  scoreSeries,
  type SeriesDef,
} from "../analysis/model.ts";
import type { LighthouseRecord } from "./record.ts";
import {
  categories,
  categoryIds,
  type Category,
  type Metric,
  type PageSummary,
} from "./report.ts";

const scoreTargets: Record<Category, number> = {
  performance: 95,
  accessibility: 95,
  "best-practices": 95,
  seo: 95,
  "agentic-browsing": 95,
};
const metricTargets: Partial<Record<Metric, number>> = {
  fcp: 1800,
  lcp: 2500,
  cls: 0.1,
};
const tableMetrics: Metric[] = ["fcp", "lcp", "cls", "tbt", "transferSize"];

const scoreDef = (id: Category) =>
  scoreSeries.find((def) => def.kind === "score" && def.id === id)!;
const metricDef = (id: Metric) =>
  metricSeries.find((def) => def.kind === "metric" && def.id === id)!;

const format = (def: SeriesDef, value: number) => {
  switch (def.unit) {
    case "score":
      return value.toFixed(0);
    case "ms":
      return `${(value / 1000).toFixed(1)} s`;
    case "unitless":
      return value.toFixed(3);
    case "bytes":
      return `${Math.round(value / 1024).toLocaleString()} KiB`;
  }
};

// Seconds with one decimal would show most timing changes as "0.0 s".
const formatChange = (def: SeriesDef, value: number) =>
  def.unit === "ms" && value < 1000
    ? `${value.toFixed(0)} ms`
    : format(def, value);

function cell(def: SeriesDef, value?: number, baseline?: number) {
  if (value === undefined || Number.isNaN(value)) return "-";
  const current = format(def, value);
  if (baseline === undefined) return current;
  const verdict = judge(def, baseline, value);
  const change = formatChange(def, Math.abs(value - baseline));
  if (verdict === "same" || change === formatChange(def, 0)) return current;
  const sign = value > baseline ? "+" : "−";
  const mark = verdict === "better" ? "🟢" : "🔴";
  return `${current} (${mark} ${sign}${change})`;
}

function baselineNote(
  baseline: LighthouseRecord | undefined,
  baseSha?: string,
) {
  if (!baseline) {
    return "No main measurement to compare with yet.";
  }
  const sha = baseline.source.sha.slice(0, 7);
  const run = baseline.source.runUrl
    ? `[\`${sha}\`](${baseline.source.runUrl})`
    : `\`${sha}\``;
  const fallback =
    baseSha && baseline.source.sha !== baseSha
      ? ` The base \`${baseSha.slice(0, 7)}\` has no measurement, so the latest main measurement is used.`
      : "";
  return `Changes are against main at ${run} (🟢 better, 🔴 worse; changes under 1% are omitted).${fallback}`;
}

function sameJobNote(sameJobBase: PageSummary[], baseSha?: string) {
  if (sameJobBase.length === 0) return "";
  const paths = sameJobBase.map((page) => page.path).join(", ");
  const base = baseSha ? ` \`${baseSha.slice(0, 7)}\`` : "";
  return ` ${paths} is compared with the base${base} measured in this same job, because runner CPU speed differs between jobs.`;
}

export function renderSummary(
  pages: PageSummary[],
  options: {
    baseline?: LighthouseRecord;
    baseSha?: string;
    sameJobBase?: PageSummary[];
  } = {},
) {
  const { baseline, baseSha, sameJobBase = [] } = options;
  const basePage = (page: PageSummary) =>
    sameJobBase.find((candidate) => candidate.path === page.path) ??
    baseline?.pages.find((candidate) => candidate.path === page.path);

  const scoresTable = [
    `| URL | ${Object.values(categories).join(" | ")} |`,
    `| --- |${" ---: |".repeat(categoryIds.length)}`,
    ...pages.map(
      (page) =>
        `| ${page.path} | ${categoryIds
          .map((id) =>
            cell(scoreDef(id), page.scores[id], basePage(page)?.scores[id]),
          )
          .join(" | ")} |`,
    ),
  ].join("\n");

  const metricsTable = [
    `| URL | ${tableMetrics.map((id) => metricDef(id).label).join(" | ")} |`,
    `| --- |${" ---: |".repeat(tableMetrics.length)}`,
    ...pages.map(
      (page) =>
        `| ${page.path} | ${tableMetrics
          .map((id) =>
            cell(metricDef(id), page.metrics[id], basePage(page)?.metrics[id]),
          )
          .join(" | ")} |`,
    ),
  ].join("\n");

  // Performance opportunities are reported in the metrics table instead.
  const failedAudits = pages
    .map((page) => ({
      path: page.path,
      audits: page.failedAudits.filter(
        (audit) => audit.category !== "performance",
      ),
    }))
    .filter((page) => page.audits.length > 0);
  const failedAuditsSection =
    failedAudits.length === 0
      ? "No audits failed outside Performance."
      : [
          "<details>",
          `<summary>${failedAudits.flatMap((page) => page.audits).length} failed audits outside Performance</summary>`,
          "",
          ...failedAudits.flatMap((page) => [
            `- ${page.path}`,
            ...page.audits.map(
              (audit) =>
                `  - ${categories[audit.category]}: ${audit.id} (${audit.title})`,
            ),
          ]),
          "",
          "</details>",
        ].join("\n");

  const warnings = pages.flatMap((page) => [
    ...(Object.entries(scoreTargets) as [Category, number][])
      .filter(([id, target]) => {
        const score = page.scores[id];
        return score !== undefined && score < target;
      })
      .map(
        ([id, target]) =>
          `${page.path}: ${id} is outside the target (${target}).`,
      ),
    ...(Object.entries(metricTargets) as [Metric, number][])
      .filter(([id, target]) => (page.metrics[id] ?? Number.NaN) > target)
      .map(
        ([id, target]) =>
          `${page.path}: ${id} is outside the target (${target}).`,
      ),
  ]);

  const markdown = `## Lighthouse (mobile, median of 3 runs)\n\n${baselineNote(baseline, baseSha)}${sameJobNote(sameJobBase, baseSha)}\n\n### Scores\n\n${scoresTable}\n\n### Performance metrics\n\n${metricsTable}\n\n### Failed audits\n\n${failedAuditsSection}\n\n${
    warnings.length === 0
      ? "All provisional targets were met."
      : `> [!WARNING]\n> ${warnings.join("\n> ")}`
  }\n`;

  return { markdown, warnings };
}
