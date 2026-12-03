import type { LighthouseRecord } from "../lib/record.ts";
import type {
  Category,
  FailedAudit,
  Metric,
  PageSummary,
  ResourceUsage,
} from "../lib/report.ts";

export type SeriesKey =
  | { kind: "score"; id: Category }
  | { kind: "metric"; id: Metric };

/**
 * The values where Lighthouse's own scoring crosses 0.9 (good) and 0.5 (poor).
 * Metric values come from the mobile `p10` and `median` options of each audit
 * in Lighthouse 13; scores use the 90 / 50 bands shown in the Lighthouse report.
 */
export type Thresholds = { good: number; poor: number };

export type SeriesDef = SeriesKey & {
  label: string;
  unit: "score" | "ms" | "unitless" | "bytes";
  better: "higher" | "lower";
  thresholds: Thresholds;
};

export const scoreSeries: SeriesDef[] = (
  [
    { kind: "score", id: "performance", label: "Performance" },
    { kind: "score", id: "accessibility", label: "Accessibility" },
    { kind: "score", id: "best-practices", label: "Best Practices" },
    { kind: "score", id: "seo", label: "SEO" },
    { kind: "score", id: "agentic-browsing", label: "Agentic Browsing" },
  ] as (SeriesKey & { label: string })[]
).map((def) => ({
  ...def,
  unit: "score",
  better: "higher",
  thresholds: { good: 90, poor: 50 },
}));

const metric = (
  id: Metric,
  label: string,
  unit: SeriesDef["unit"],
  thresholds: Thresholds,
): SeriesDef => ({
  kind: "metric",
  id,
  label,
  unit,
  better: "lower",
  thresholds,
});

export const metricSeries: SeriesDef[] = [
  metric("fcp", "FCP", "ms", { good: 1800, poor: 3000 }),
  metric("lcp", "LCP", "ms", { good: 2500, poor: 4000 }),
  metric("cls", "CLS", "unitless", { good: 0.1, poor: 0.25 }),
  metric("tbt", "TBT", "ms", { good: 200, poor: 600 }),
  metric("si", "Speed Index", "ms", { good: 3387, poor: 5800 }),
  metric("tti", "TTI", "ms", { good: 3785, poor: 7300 }),
  // Lighthouse only passes or fails server response time, at 600 ms.
  metric("ttfb", "TTFB", "ms", { good: 600, poor: 600 }),
  metric("transferSize", "Transfer size", "bytes", {
    good: 2667 * 1024,
    poor: 4000 * 1024,
  }),
];

export type Rating = "good" | "average" | "poor";

export function rate(
  def: Pick<SeriesDef, "better" | "thresholds">,
  value: number,
): Rating {
  const { good, poor } = def.thresholds;
  if (def.better === "higher") {
    return value >= good ? "good" : value >= poor ? "average" : "poor";
  }
  return value <= good ? "good" : value <= poor ? "average" : "poor";
}

export type RatingBand = { rating: Rating; from: number; to: number };

/** Splits the visible value range [min, max] into the rating bands it crosses. */
export function ratingBands(
  def: Pick<SeriesDef, "better" | "thresholds">,
  min: number,
  max: number,
): RatingBand[] {
  const { good, poor } = def.thresholds;
  const [low, high] = [Math.min(good, poor), Math.max(good, poor)];
  const bands: RatingBand[] =
    def.better === "higher"
      ? [
          { rating: "poor", from: -Infinity, to: low },
          { rating: "average", from: low, to: high },
          { rating: "good", from: high, to: Infinity },
        ]
      : [
          { rating: "good", from: -Infinity, to: low },
          { rating: "average", from: low, to: high },
          { rating: "poor", from: high, to: Infinity },
        ];
  return bands
    .map((band) => ({
      ...band,
      from: Math.max(band.from, min),
      to: Math.min(band.to, max),
    }))
    .filter((band) => band.to > band.from);
}

export const findPage = (record: LighthouseRecord, pagePath: string) =>
  record.pages.find((page) => page.path === pagePath);

export function valueOf(
  page: PageSummary | undefined,
  key: SeriesKey,
): number | undefined {
  if (!page) return undefined;
  return key.kind === "score" ? page.scores[key.id] : page.metrics[key.id];
}

export function formatValue(def: Pick<SeriesDef, "unit">, value: number) {
  switch (def.unit) {
    case "score":
      return value.toFixed(0);
    case "ms":
      return value >= 1000
        ? `${(value / 1000).toFixed(2)} s`
        : `${value.toFixed(0)} ms`;
    case "unitless":
      return value.toFixed(3);
    case "bytes":
      return `${(value / 1024).toFixed(0)} KiB`;
  }
}

export function formatDelta(def: Pick<SeriesDef, "unit">, delta: number) {
  const sign = delta > 0 ? "+" : delta < 0 ? "−" : "±";
  return `${sign}${formatValue(def, Math.abs(delta))}`;
}

export type Verdict = "better" | "worse" | "same";

export function judge(
  def: Pick<SeriesDef, "unit" | "better">,
  before: number,
  after: number,
): Verdict {
  // Differences hidden by the display precision are noise, not changes.
  if (formatValue(def, before) === formatValue(def, after)) return "same";
  // Sub-1% movement in timings and sizes is within Lighthouse's run-to-run noise.
  if (
    def.unit !== "score" &&
    Math.abs(after - before) <
      Math.max(Math.abs(before), Math.abs(after)) * 0.01
  ) {
    return "same";
  }
  const improved = def.better === "higher" ? after > before : after < before;
  return improved ? "better" : "worse";
}

const auditKey = (audit: FailedAudit) => `${audit.category}/${audit.id}`;

export function diffAudits(before: FailedAudit[], after: FailedAudit[]) {
  const beforeKeys = new Set(before.map(auditKey));
  const afterKeys = new Set(after.map(auditKey));
  return {
    added: after.filter((audit) => !beforeKeys.has(auditKey(audit))),
    resolved: before.filter((audit) => !afterKeys.has(auditKey(audit))),
    remaining: after.filter((audit) => beforeKeys.has(auditKey(audit))),
  };
}

export type ResourceDiff = {
  type: string;
  label: string;
  before?: ResourceUsage;
  after?: ResourceUsage;
};

export function diffResources(
  before: ResourceUsage[],
  after: ResourceUsage[],
): ResourceDiff[] {
  const types = [
    ...new Set([...before, ...after].map((resource) => resource.type)),
  ];
  return types
    .map((type) => {
      const beforeUsage = before.find((resource) => resource.type === type);
      const afterUsage = after.find((resource) => resource.type === type);
      return {
        type,
        label: (afterUsage ?? beforeUsage)!.label,
        before: beforeUsage,
        after: afterUsage,
      };
    })
    .sort(
      (left, right) =>
        Number(right.type === "total") - Number(left.type === "total") ||
        Math.max(
          right.before?.transferSize ?? 0,
          right.after?.transferSize ?? 0,
        ) -
          Math.max(
            left.before?.transferSize ?? 0,
            left.after?.transferSize ?? 0,
          ),
    );
}

export const mainBranch = "main";

// A manual run can target any branch, so the event alone does not make a run part of the baseline.
export const isMainline = (record: LighthouseRecord) =>
  record.source.event !== "pull_request" && record.source.branch === mainBranch;

export function recordLabel(record: LighthouseRecord) {
  const date = new Date(record.measuredAt);
  const pad = (value: number) => value.toString().padStart(2, "0");
  const when = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const where = record.source.pullRequest
    ? `PR #${record.source.pullRequest.number}`
    : record.source.branch;
  return `${when} · ${where} · ${record.source.sha.slice(0, 7)}`;
}

/**
 * Compares the newest record against the mainline state it would be judged
 * against: the latest mainline record measured before it.
 */
export function defaultComparison(records: LighthouseRecord[]) {
  const after = records.at(-1);
  if (!after) return undefined;
  const earlier = records.slice(0, -1);
  const before = earlier.findLast(isMainline) ?? earlier.at(-1) ?? after;
  return { before, after };
}

export function pagePaths(records: LighthouseRecord[]) {
  return [
    ...new Set(
      records.flatMap((record) => record.pages.map((page) => page.path)),
    ),
  ].sort((left, right) => left.localeCompare(right));
}

export function niceTicks(min: number, max: number, count = 4) {
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1;
    return niceTicks(min - pad, max + pad, count);
  }
  const rawStep = (max - min) / count;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step =
    [1, 2, 5, 10]
      .map((factor) => factor * magnitude)
      .find((candidate) => candidate >= rawStep) ?? 10 * magnitude;
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let value = start; value <= end + step / 2; value += step) {
    ticks.push(Number(value.toPrecision(12)));
  }
  return ticks;
}

const decimalsFor = (step: number) =>
  Math.max(0, -Math.floor(Math.log10(step) + 1e-9));

/** Formats axis ticks with just enough precision to tell neighbours apart. */
export function formatTick(
  def: Pick<SeriesDef, "unit">,
  value: number,
  step: number,
) {
  switch (def.unit) {
    case "score":
      return value.toFixed(0);
    case "ms":
      return Math.abs(value) >= 1000
        ? `${(value / 1000).toFixed(decimalsFor(step / 1000))} s`
        : `${value.toFixed(decimalsFor(step))} ms`;
    case "unitless":
      return value.toFixed(decimalsFor(step));
    case "bytes":
      return `${(value / 1024).toFixed(decimalsFor(step / 1024))} KiB`;
  }
}
