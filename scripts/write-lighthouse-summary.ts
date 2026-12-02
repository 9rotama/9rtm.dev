import { writeFile } from "node:fs/promises";
import {
  categories,
  categoryIds,
  loadReports,
  summarizePages,
  type Category,
  type FailedAudit,
} from "./lighthouse/report.ts";

type SummaryRow = {
  url: string;
  scores: Record<Category, number | undefined>;
  fcp: number;
  lcp: number;
  cls: number;
  tbt: number;
  transferSize: number;
  failedAudits: FailedAudit[];
};

const reportsDirectory = ".lighthouseci";
const scoreThresholds: Record<Category, number> = {
  performance: 95,
  accessibility: 95,
  "best-practices": 95,
  seo: 95,
  "agentic-browsing": 95,
};
const metricThresholds = {
  fcp: 1800,
  lcp: 2500,
  cls: 0.1,
};

type WarningMetric = keyof typeof metricThresholds;

const formatMilliseconds = (value: number) => `${(value / 1000).toFixed(1)} s`;
const formatBytes = (value: number) =>
  `${Math.round(value / 1024).toLocaleString()} KiB`;
const formatScore = (value: number | undefined) => value?.toString() ?? "-";

const rows: SummaryRow[] = summarizePages(
  await loadReports(reportsDirectory),
).map((page) => ({
  url: page.path,
  scores: Object.fromEntries(
    categoryIds.map((category) => [category, page.scores[category]]),
  ) as Record<Category, number | undefined>,
  fcp: page.metrics.fcp ?? Number.NaN,
  lcp: page.metrics.lcp ?? Number.NaN,
  cls: page.metrics.cls ?? Number.NaN,
  tbt: page.metrics.tbt ?? Number.NaN,
  transferSize: page.metrics.transferSize ?? Number.NaN,
  // Performance opportunities are reported in the metrics table instead.
  failedAudits: page.failedAudits.filter(
    (audit) => audit.category !== "performance",
  ),
}));

const scoresTable = [
  `| URL | ${Object.values(categories).join(" | ")} |`,
  `| --- |${" ---: |".repeat(Object.keys(categories).length)}`,
  ...rows.map(
    (row) =>
      `| ${row.url} | ${Object.values(row.scores).map(formatScore).join(" | ")} |`,
  ),
].join("\n");

const metricsTable = [
  "| URL | FCP | LCP | CLS | TBT | Transfer size |",
  "| --- | ---: | ---: | ---: | ---: | ---: |",
  ...rows.map(
    (row) =>
      `| ${row.url} | ${formatMilliseconds(row.fcp)} | ${formatMilliseconds(row.lcp)} | ${row.cls.toFixed(3)} | ${formatMilliseconds(row.tbt)} | ${formatBytes(row.transferSize)} |`,
  ),
].join("\n");

const rowsWithFailedAudits = rows.filter((row) => row.failedAudits.length > 0);
const failedAuditsSection =
  rowsWithFailedAudits.length === 0
    ? "No audits failed outside Performance."
    : [
        "<details>",
        `<summary>${rowsWithFailedAudits.flatMap((row) => row.failedAudits).length} failed audits outside Performance</summary>`,
        "",
        ...rowsWithFailedAudits.flatMap((row) => [
          `- ${row.url}`,
          ...row.failedAudits.map(
            (audit) =>
              `  - ${categories[audit.category]}: ${audit.id} (${audit.title})`,
          ),
        ]),
        "",
        "</details>",
      ].join("\n");

const warnings = rows.flatMap((row) => [
  ...(Object.entries(scoreThresholds) as [Category, number][])
    .filter(([category, threshold]) => {
      const score = row.scores[category];
      return score !== undefined && score < threshold;
    })
    .map(
      ([category, threshold]) =>
        `${row.url}: ${category} is outside the target (${threshold}).`,
    ),
  ...(Object.entries(metricThresholds) as [WarningMetric, number][])
    .filter(([metric, threshold]) => row[metric] > threshold)
    .map(
      ([metric, threshold]) =>
        `${row.url}: ${metric} is outside the target (${threshold}).`,
    ),
]);

const summary = `## Lighthouse (mobile, median of 3 runs)\n\n### Scores\n\n${scoresTable}\n\n### Performance metrics\n\n${metricsTable}\n\n### Failed audits\n\n${failedAuditsSection}\n\n${
  warnings.length === 0
    ? "All provisional targets were met."
    : `> [!WARNING]\n> ${warnings.join("\n> ")}`
}\n`;

if (process.env.GITHUB_STEP_SUMMARY) {
  await writeFile(process.env.GITHUB_STEP_SUMMARY, summary, { flag: "a" });
}

console.log(summary);
for (const warning of warnings) {
  console.log(`::warning title=Lighthouse provisional target::${warning}`);
}
