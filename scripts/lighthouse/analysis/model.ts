import type { LighthouseRecord } from "../record.ts";
import type {
  Category,
  FailedAudit,
  Metric,
  PageSummary,
  ResourceUsage,
} from "../report.ts";

export type SeriesKey =
  | { kind: "score"; id: Category }
  | { kind: "metric"; id: Metric };

export type SeriesDef = SeriesKey & {
  label: string;
  unit: "score" | "ms" | "unitless" | "bytes";
  better: "higher" | "lower";
};

export const scoreSeries: SeriesDef[] = [
  { kind: "score", id: "performance", label: "Performance" },
  { kind: "score", id: "accessibility", label: "Accessibility" },
  { kind: "score", id: "best-practices", label: "Best Practices" },
  { kind: "score", id: "seo", label: "SEO" },
  { kind: "score", id: "agentic-browsing", label: "Agentic Browsing" },
].map((def) => ({
  ...(def as SeriesKey & { label: string }),
  unit: "score",
  better: "higher",
}));

export const metricSeries: SeriesDef[] = [
  { kind: "metric", id: "fcp", label: "FCP", unit: "ms", better: "lower" },
  { kind: "metric", id: "lcp", label: "LCP", unit: "ms", better: "lower" },
  {
    kind: "metric",
    id: "cls",
    label: "CLS",
    unit: "unitless",
    better: "lower",
  },
  { kind: "metric", id: "tbt", label: "TBT", unit: "ms", better: "lower" },
  {
    kind: "metric",
    id: "si",
    label: "Speed Index",
    unit: "ms",
    better: "lower",
  },
  { kind: "metric", id: "tti", label: "TTI", unit: "ms", better: "lower" },
  { kind: "metric", id: "ttfb", label: "TTFB", unit: "ms", better: "lower" },
  {
    kind: "metric",
    id: "transferSize",
    label: "Transfer size",
    unit: "bytes",
    better: "lower",
  },
];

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

export const isMainline = (record: LighthouseRecord) =>
  record.source.event !== "pull_request";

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
