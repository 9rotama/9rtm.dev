import { expect, it } from "vitest";
import {
  defaultComparison,
  diffAudits,
  diffResources,
  formatTick,
  judge,
  niceTicks,
} from "../scripts/lighthouse/analysis/model.ts";
import type { LighthouseRecord } from "../scripts/lighthouse/record.ts";

const record = (
  measuredAt: string,
  event: "push" | "pull_request",
): LighthouseRecord => ({
  schemaVersion: 1,
  measuredAt,
  source: {
    event,
    branch: event === "push" ? "main" : "feat/x",
    sha: measuredAt,
  },
  lighthouseVersion: "13.6.0",
  formFactor: "mobile",
  pages: [],
});

it("compares the newest run against the latest main run before it", () => {
  const records = [
    record("2026-12-01T00:00:00Z", "push"),
    record("2026-12-02T00:00:00Z", "push"),
    record("2026-12-03T00:00:00Z", "pull_request"),
    record("2026-12-04T00:00:00Z", "pull_request"),
  ];

  expect(defaultComparison(records)).toEqual({
    before: records[1],
    after: records[3],
  });
});

it("falls back to the previous run when no main run exists", () => {
  const records = [
    record("2026-12-01T00:00:00Z", "pull_request"),
    record("2026-12-02T00:00:00Z", "pull_request"),
  ];

  expect(defaultComparison(records)).toEqual({
    before: records[0],
    after: records[1],
  });
  expect(defaultComparison([])).toBeUndefined();
});

it("judges direction per series and ignores changes within noise", () => {
  const score = { unit: "score", better: "higher" } as const;
  const timing = { unit: "ms", better: "lower" } as const;

  expect(judge(score, 90, 92)).toBe("better");
  expect(judge(timing, 2000, 2300)).toBe("worse");
  expect(judge(timing, 2000, 2010)).toBe("same");
  expect(judge(score, 90, 90.2)).toBe("same");
});

it("splits failed audits into added, resolved and remaining", () => {
  const audit = (id: string) => ({
    category: "accessibility" as const,
    id,
    title: id,
  });

  expect(
    diffAudits([audit("a"), audit("b")], [audit("b"), audit("c")]),
  ).toEqual({
    added: [audit("c")],
    resolved: [audit("a")],
    remaining: [audit("b")],
  });
});

it("lists the total first, then resource types by largest size", () => {
  const usage = (type: string, transferSize: number) => ({
    type,
    label: type,
    requestCount: 1,
    transferSize,
  });

  expect(
    diffResources(
      [usage("font", 50), usage("total", 300)],
      [usage("script", 200), usage("total", 250)],
    ).map((diff) => diff.type),
  ).toEqual(["total", "script", "font"]);
});

it("produces evenly stepped axis ticks whose labels stay distinct", () => {
  const ticks = niceTicks(0.0042, 0.0063);
  const labels = ticks.map((tick) =>
    formatTick({ unit: "unitless" }, tick, ticks[1] - ticks[0]),
  );

  expect(new Set(labels).size).toBe(labels.length);
  expect(ticks[0]).toBeLessThanOrEqual(0.0042);
  expect(ticks.at(-1)).toBeGreaterThanOrEqual(0.0063);
});

it("pads a flat series so its axis still has a range", () => {
  const ticks = niceTicks(100, 100);

  expect(ticks.length).toBeGreaterThan(1);
  expect(ticks[0]).toBeLessThan(100);
});
