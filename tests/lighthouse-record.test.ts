import { expect, it } from "vitest";
import {
  createRecord,
  recordFileName,
  sourceFromGitHubEnv,
} from "../scripts/lighthouse/lib/record.ts";
import {
  summarizePages,
  type LighthouseReport,
} from "../scripts/lighthouse/lib/report.ts";

type RunOptions = {
  url?: string;
  fetchTime?: string;
  performance?: number;
  lcp?: number;
  scores?: Record<string, number | null>;
  scriptBytes?: number;
};

const run = ({
  url = "http://127.0.0.1:4173/",
  fetchTime = "2026-12-01T00:00:00.000Z",
  performance = 0.9,
  lcp = 2000,
  scores = {},
  scriptBytes = 1000,
}: RunOptions = {}): LighthouseReport => {
  const audit = (score: number | null, numericValue?: number) => ({
    score,
    numericValue,
    title: "title",
  });
  return {
    requestedUrl: url,
    fetchTime,
    lighthouseVersion: "13.6.0",
    configSettings: { formFactor: "mobile" },
    audits: {
      "first-contentful-paint": audit(1, 900),
      "largest-contentful-paint": audit(0.8, lcp),
      "cumulative-layout-shift": audit(1, 0.01),
      "total-blocking-time": audit(1, 100),
      "speed-index": audit(1, 1200),
      interactive: audit(0.3, 9000),
      "server-response-time": audit(1, 8),
      "total-byte-weight": audit(1, 4000),
      "render-blocking-insight": {
        ...audit(scores["render-blocking-insight"] ?? 1),
        title: "Render-blocking requests",
      },
      "unused-css-rules": audit(scores["unused-css-rules"] ?? 1),
      "color-contrast": {
        ...audit(scores["color-contrast"] ?? 1),
        title: "Contrast",
      },
      "informational-a11y": audit(0),
      "resource-summary": {
        ...audit(null),
        details: {
          items: [
            {
              resourceType: "total",
              label: "Total",
              requestCount: 2,
              transferSize: 4000,
            },
            {
              resourceType: "script",
              label: "Script",
              requestCount: 1,
              transferSize: scriptBytes,
            },
          ],
        },
      },
    },
    categories: {
      performance: {
        score: performance,
        auditRefs: [
          { id: "largest-contentful-paint", weight: 25, group: "metrics" },
          { id: "interactive", weight: 0, group: "hidden" },
          { id: "render-blocking-insight", weight: 0, group: "insights" },
          { id: "unused-css-rules", weight: 0, group: "diagnostics" },
        ],
      },
      accessibility: {
        score: 0.96,
        auditRefs: [
          { id: "color-contrast", weight: 7 },
          { id: "informational-a11y", weight: 0 },
        ],
      },
    },
  };
};

it("summarizes each page with median scores, metrics and resource sizes", () => {
  const [page] = summarizePages([
    run({ performance: 0.7, lcp: 3000, scriptBytes: 300 }),
    run({ performance: 0.9, lcp: 1000, scriptBytes: 100 }),
    run({ performance: 0.8, lcp: 2000, scriptBytes: 200 }),
  ]);

  expect(page.path).toBe("/");
  expect(page.runs).toBe(3);
  expect(page.scores).toEqual({ performance: 80, accessibility: 96 });
  expect(page.metrics.lcp).toBe(2000);
  expect(page.resources).toContainEqual({
    type: "script",
    label: "Script",
    requestCount: 1,
    transferSize: 200,
  });
});

it("records audits that fail in most runs, using Lighthouse's 0.9 pass line for performance", () => {
  const failing = {
    "render-blocking-insight": 0.5,
    "unused-css-rules": 0.95,
    "color-contrast": 0,
  };
  const [page] = summarizePages([
    run({ scores: failing }),
    run({ scores: failing }),
    run(),
  ]);

  expect(page.failedAudits).toEqual([
    {
      category: "performance",
      id: "render-blocking-insight",
      title: "Render-blocking requests",
    },
    { category: "accessibility", id: "color-contrast", title: "Contrast" },
  ]);
});

it("does not report metric audits or weightless non-performance audits as failed", () => {
  const [page] = summarizePages([run(), run(), run()]);

  expect(page.failedAudits.map((audit) => audit.id)).not.toContain(
    "interactive",
  );
  expect(page.failedAudits.map((audit) => audit.id)).not.toContain(
    "informational-a11y",
  );
});

it("dates a record by its first run and names the file after time and run", () => {
  const record = createRecord(
    [
      run({ fetchTime: "2026-12-01T15:13:00.000Z" }),
      run({
        url: "http://127.0.0.1:4173/notes",
        fetchTime: "2026-12-01T15:12:28.775Z",
      }),
    ],
    { event: "push", branch: "main", sha: "abcdef0123", runId: "42" },
  );

  expect(record.measuredAt).toBe("2026-12-01T15:12:28.775Z");
  expect(record.pages.map((page) => page.path)).toEqual(["/", "/notes"]);
  expect(recordFileName(record)).toBe("20261201T151228-42.json");
});

it("refuses to create a record without reports", () => {
  expect(() =>
    createRecord([], { event: "push", branch: "main", sha: "abc" }),
  ).toThrow();
});

it("reads the pull request and run from the GitHub Actions environment", () => {
  expect(
    sourceFromGitHubEnv({
      GITHUB_EVENT_NAME: "pull_request",
      GITHUB_RUN_ID: "7",
      GITHUB_SERVER_URL: "https://github.com",
      GITHUB_REPOSITORY: "owner/repo",
      LIGHTHOUSE_BRANCH: "feat/x",
      LIGHTHOUSE_SHA: "abc",
      LIGHTHOUSE_PR_NUMBER: "12",
      LIGHTHOUSE_PR_TITLE: "feat: x",
      LIGHTHOUSE_COMMIT_MESSAGE: "",
    }),
  ).toEqual({
    event: "pull_request",
    branch: "feat/x",
    sha: "abc",
    pullRequest: { number: 12, title: "feat: x" },
    runId: "7",
    runUrl: "https://github.com/owner/repo/actions/runs/7",
  });
});

it("keeps only the first line of a push commit message", () => {
  expect(
    sourceFromGitHubEnv({
      GITHUB_EVENT_NAME: "push",
      LIGHTHOUSE_BRANCH: "main",
      LIGHTHOUSE_SHA: "abc",
      LIGHTHOUSE_COMMIT_MESSAGE: "Merge pull request #1\n\nbody",
    }),
  ).toEqual({
    event: "push",
    branch: "main",
    sha: "abc",
    commitMessage: "Merge pull request #1",
  });
});
