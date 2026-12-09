import {
  summarizePages,
  type LighthouseReport,
  type PageSummary,
} from "./report.ts";

export const recordsDirectory = "records";

export type RecordSource = {
  event: string;
  branch: string;
  sha: string;
  commitMessage?: string;
  pullRequest?: { number: number; title?: string };
  runId?: string;
  runUrl?: string;
};

export type LighthouseRecord = {
  schemaVersion: 1;
  measuredAt: string;
  source: RecordSource;
  lighthouseVersion: string;
  formFactor: string;
  pages: PageSummary[];
};

export const mainBranch = "main";

// A manual run can target any branch, so the event alone does not make a run part of the baseline.
export const isMainline = (record: LighthouseRecord) =>
  record.source.event !== "pull_request" && record.source.branch === mainBranch;

/**
 * Picks the mainline record a new run should be judged against: the one
 * measured at `baseSha` when it exists, otherwise the latest mainline record.
 * `records` must be sorted oldest first.
 */
export function selectBaseline(
  records: LighthouseRecord[],
  baseSha?: string,
): LighthouseRecord | undefined {
  const mainline = records.filter(isMainline);
  return (
    (baseSha && mainline.findLast((record) => record.source.sha === baseSha)) ||
    mainline.at(-1)
  );
}

export function createRecord(
  reports: LighthouseReport[],
  source: RecordSource,
): LighthouseRecord {
  if (reports.length === 0) {
    throw new Error("No Lighthouse reports to record.");
  }
  const [first] = [...reports].sort((left, right) =>
    left.fetchTime.localeCompare(right.fetchTime),
  );
  return {
    schemaVersion: 1,
    measuredAt: first.fetchTime,
    source,
    lighthouseVersion: first.lighthouseVersion,
    formFactor: first.configSettings.formFactor,
    pages: summarizePages(reports),
  };
}

export function recordFileName(record: LighthouseRecord): string {
  const timestamp = record.measuredAt.replace(/[-:]/g, "").replace(/\..*/, "");
  const id = record.source.runId ?? record.source.sha.slice(0, 7);
  return `${timestamp}-${id}.json`;
}

export function sourceFromGitHubEnv(env: NodeJS.ProcessEnv): RecordSource {
  const required = (name: string) => {
    const value = env[name];
    if (!value) throw new Error(`${name} is not set.`);
    return value;
  };
  const pullRequestNumber = env.LIGHTHOUSE_PR_NUMBER;
  const runId = env.GITHUB_RUN_ID;
  return {
    event: required("GITHUB_EVENT_NAME"),
    branch: required("LIGHTHOUSE_BRANCH"),
    sha: required("LIGHTHOUSE_SHA"),
    ...(env.LIGHTHOUSE_COMMIT_MESSAGE && {
      commitMessage: env.LIGHTHOUSE_COMMIT_MESSAGE.split("\n")[0],
    }),
    ...(pullRequestNumber && {
      pullRequest: {
        number: Number(pullRequestNumber),
        ...(env.LIGHTHOUSE_PR_TITLE && { title: env.LIGHTHOUSE_PR_TITLE }),
      },
    }),
    ...(runId && {
      runId,
      runUrl: `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${runId}`,
    }),
  };
}
