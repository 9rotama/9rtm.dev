import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export const categories = {
  performance: "Performance",
  accessibility: "Accessibility",
  "best-practices": "Best Practices",
  seo: "SEO",
  "agentic-browsing": "Agentic Browsing",
} as const;

export type Category = keyof typeof categories;

export const categoryIds = Object.keys(categories) as Category[];

export const metricAudits = {
  fcp: "first-contentful-paint",
  lcp: "largest-contentful-paint",
  cls: "cumulative-layout-shift",
  tbt: "total-blocking-time",
  si: "speed-index",
  tti: "interactive",
  ttfb: "server-response-time",
  transferSize: "total-byte-weight",
} as const;

export type Metric = keyof typeof metricAudits;

export const metricIds = Object.keys(metricAudits) as Metric[];

const trackedMetricAuditIds = new Set<string>(Object.values(metricAudits));

type AuditRef = { id: string; weight: number; group?: string };

export type LighthouseReport = {
  requestedUrl: string;
  fetchTime: string;
  lighthouseVersion: string;
  configSettings: { formFactor: string };
  audits: Record<
    string,
    {
      numericValue?: number;
      score: number | null;
      title: string;
      details?: { items?: unknown[] };
    }
  >;
  categories: Partial<
    Record<Category, { score: number | null; auditRefs: AuditRef[] }>
  >;
};

export type FailedAudit = { category: Category; id: string; title: string };

export type ResourceUsage = {
  type: string;
  label: string;
  requestCount: number;
  transferSize: number;
};

export type PageSummary = {
  path: string;
  runs: number;
  scores: Partial<Record<Category, number>>;
  metrics: Partial<Record<Metric, number>>;
  failedAudits: FailedAudit[];
  resources: ResourceUsage[];
};

// Lighthouse itself treats a performance audit below 0.9 as needing attention.
const performancePassThreshold = 0.9;

export const median = (values: number[]) => {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length / 2)];
};

export async function loadReports(
  directory: string,
): Promise<LighthouseReport[]> {
  const files = (await readdir(directory)).filter(
    (file) => file.startsWith("lhr-") && file.endsWith(".json"),
  );
  return Promise.all(
    files.map(
      async (file) =>
        JSON.parse(
          await readFile(path.join(directory, file), "utf8"),
        ) as LighthouseReport,
    ),
  );
}

const isFailed = (category: Category, score: number | null | undefined) =>
  typeof score === "number" &&
  score < (category === "performance" ? performancePassThreshold : 1);

const auditIdsToCheck = (pageReports: LighthouseReport[], category: Category) =>
  new Set(
    pageReports.flatMap(
      (report) =>
        report.categories[category]?.auditRefs
          .filter((ref) =>
            category === "performance"
              ? // Metric audits are tracked as metrics, not as failed audits.
                ref.group !== "metrics" && !trackedMetricAuditIds.has(ref.id)
              : // Weight-0 audits are informational and do not lower the category score.
                ref.weight > 0,
          )
          .map((ref) => ref.id) ?? [],
    ),
  );

const failedAudits = (pageReports: LighthouseReport[]): FailedAudit[] =>
  categoryIds.flatMap((category) =>
    [...auditIdsToCheck(pageReports, category)].flatMap((id) => {
      const failedRuns = pageReports.filter(
        (report) =>
          report.categories[category] &&
          isFailed(category, report.audits[id]?.score),
      );
      return failedRuns.length > pageReports.length / 2
        ? [{ category, id, title: failedRuns[0].audits[id].title }]
        : [];
    }),
  );

const categoryScore = (pageReports: LighthouseReport[], category: Category) => {
  const scores = pageReports
    .map((report) => report.categories[category]?.score)
    .filter((score) => typeof score === "number");
  return scores.length === 0 ? undefined : Math.round(median(scores) * 100);
};

const metricValue = (pageReports: LighthouseReport[], metric: Metric) => {
  const values = pageReports
    .map((report) => report.audits[metricAudits[metric]]?.numericValue)
    .filter((value) => typeof value === "number");
  return values.length === 0 ? undefined : median(values);
};

const resourceUsage = (pageReports: LighthouseReport[]): ResourceUsage[] => {
  const items = pageReports.flatMap(
    (report) =>
      (report.audits["resource-summary"]?.details?.items ?? []) as {
        resourceType: string;
        label: string;
        requestCount: number;
        transferSize: number;
      }[],
  );
  return [...Map.groupBy(items, (item) => item.resourceType).entries()].map(
    ([type, typeItems]) => ({
      type,
      label: typeItems[0].label,
      requestCount: median(typeItems.map((item) => item.requestCount)),
      transferSize: median(typeItems.map((item) => item.transferSize)),
    }),
  );
};

const definedEntries = <K extends string, V>(entries: [K, V | undefined][]) =>
  Object.fromEntries(
    entries.filter(([, value]) => value !== undefined),
  ) as Partial<Record<K, V>>;

export function summarizePages(reports: LighthouseReport[]): PageSummary[] {
  return [
    ...Map.groupBy(
      reports,
      (report) => new URL(report.requestedUrl).pathname,
    ).entries(),
  ]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([pagePath, pageReports]) => ({
      path: pagePath,
      runs: pageReports.length,
      scores: definedEntries(
        categoryIds.map((category) => [
          category,
          categoryScore(pageReports, category),
        ]),
      ),
      metrics: definedEntries(
        metricIds.map((metric) => [metric, metricValue(pageReports, metric)]),
      ),
      failedAudits: failedAudits(pageReports),
      resources: resourceUsage(pageReports),
    }));
}
