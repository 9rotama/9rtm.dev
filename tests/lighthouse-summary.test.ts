import { expect, it } from "vitest";
import {
  selectBaseline,
  type LighthouseRecord,
} from "../scripts/lighthouse/lib/record.ts";
import type { PageSummary } from "../scripts/lighthouse/lib/report.ts";
import { renderSummary } from "../scripts/lighthouse/lib/summary.ts";

const page = (
  overrides: { performance?: number; lcp?: number; tbt?: number } = {},
): PageSummary => ({
  path: "/",
  runs: 3,
  scores: {
    performance: overrides.performance ?? 80,
    accessibility: 96,
    "best-practices": 100,
    seo: 100,
    "agentic-browsing": 100,
  },
  metrics: {
    fcp: 900,
    lcp: overrides.lcp ?? 2000,
    cls: 0.01,
    tbt: overrides.tbt ?? 100,
    transferSize: 500 * 1024,
  },
  failedAudits: [],
  resources: [],
});

const record = (
  sha: string,
  event: string,
  branch: string,
  pages: PageSummary[] = [],
): LighthouseRecord => ({
  schemaVersion: 1,
  measuredAt: "2026-12-01T00:00:00Z",
  source: { event, branch, sha },
  lighthouseVersion: "13.6.0",
  formFactor: "mobile",
  pages,
});

const row = (markdown: string, heading: string) =>
  markdown
    .split(`### ${heading}`)[1]
    .split("\n")
    .find((line) => line.startsWith("| / "));

it("prefers the main run measured at the PR base, then the latest main run", () => {
  const records = [
    record("base", "push", "main"),
    record("later", "push", "main"),
    record("pr", "pull_request", "feat/x"),
    record("manual", "workflow_dispatch", "feat/x"),
  ];

  expect(selectBaseline(records, "base")?.source.sha).toBe("base");
  expect(selectBaseline(records, "unmeasured")?.source.sha).toBe("later");
  expect(selectBaseline(records)?.source.sha).toBe("later");
  expect(selectBaseline(records.slice(2))).toBeUndefined();
});

it("marks each value that moved against main as better or worse", () => {
  const { markdown } = renderSummary(
    [page({ performance: 77, lcp: 1500, tbt: 100 })],
    {
      baseline: record("abcdef0123", "push", "main", [
        page({ performance: 82, lcp: 2000, tbt: 100 }),
      ]),
      baseSha: "abcdef0123",
    },
  );

  expect(markdown).toContain("Changes are against main at `abcdef0`");
  expect(row(markdown, "Scores")).toContain("| 77 (🔴 −5) | 96 |");
  expect(row(markdown, "Performance metrics")).toBe(
    "| / | 0.9 s | 1.5 s (🟢 −500 ms) | 0.010 | 0.1 s | 500 KiB |",
  );
});

it("omits changes too small to show at the displayed precision", () => {
  const { markdown } = renderSummary([page({ tbt: 0.4 })], {
    baseline: record("abcdef0123", "push", "main", [page({ tbt: 0.1 })]),
  });

  expect(row(markdown, "Performance metrics")).toContain("| 0.0 s |");
});

it("says when the PR base was not measured and the latest main run is used instead", () => {
  const { markdown } = renderSummary([page()], {
    baseline: record("latest0000", "push", "main", [page()]),
    baseSha: "base000000",
  });

  expect(markdown).toContain(
    "The base `base000` has no measurement, so the latest main measurement is used.",
  );
});

it("shows plain values when there is no main run to compare with", () => {
  const { markdown } = renderSummary([page({ performance: 77 })]);

  expect(markdown).toContain("No main measurement to compare with yet.");
  expect(row(markdown, "Scores")).toBe("| / | 77 | 96 | 100 | 100 | 100 |");
});

it("warns about values outside the provisional targets", () => {
  const { warnings } = renderSummary([page({ performance: 77, lcp: 3000 })]);

  expect(warnings).toEqual([
    "/: performance is outside the target (95).",
    "/: lcp is outside the target (2500).",
  ]);
});

it("compares pages measured on the PR base in the same job against that run, not the stored main run", () => {
  const { markdown } = renderSummary(
    [
      page({ performance: 74 }),
      { ...page({ performance: 90 }), path: "/notes" },
    ],
    {
      baseline: record("abcdef0123", "push", "main", [
        page({ performance: 66 }),
        { ...page({ performance: 93 }), path: "/notes" },
      ]),
      baseSha: "abcdef0123",
      sameJobBase: [page({ performance: 76 })],
    },
  );

  expect(row(markdown, "Scores")).toContain("| 74 (🔴 −2) |");
  expect(markdown).toContain("| /notes | 90 (🔴 −3) |");
  expect(markdown).toContain(
    "/ is compared with the base `abcdef0` measured in this same job",
  );
});
