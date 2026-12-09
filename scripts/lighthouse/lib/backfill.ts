import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { createRecord, recordFileName, type RecordSource } from "./record.ts";
import { loadReports } from "./report.ts";

const execFileAsync = promisify(execFile);
const ghText = async (args: string[]) =>
  (await execFileAsync("gh", args, { maxBuffer: 64 * 1024 * 1024 })).stdout;
const gh = async <T>(args: string[]) => JSON.parse(await ghText(args)) as T;

const artifactName = "lighthouse-reports";
const parallelDownloads = 4;

type Run = {
  id: number;
  event: string;
  head_branch: string;
  head_sha: string;
  html_url: string;
  head_commit: { message: string } | null;
  pull_requests: { number: number }[];
};

async function pullRequestOf(repository: string, run: Run) {
  const number =
    run.pull_requests[0]?.number ??
    (
      await gh<{ number: number }[]>([
        "api",
        `repos/${repository}/commits/${run.head_sha}/pulls`,
      ])
    )[0]?.number;
  if (number === undefined) return undefined;
  const { title } = await gh<{ title: string }>([
    "api",
    `repos/${repository}/pulls/${number}`,
  ]);
  return { number, title };
}

async function recordRun(
  repository: string,
  runId: string,
  outputDirectory: string,
) {
  const run = await gh<Run>([
    "api",
    `repos/${repository}/actions/runs/${runId}`,
  ]);
  const downloadDirectory = await mkdtemp(
    path.join(os.tmpdir(), `lighthouse-${runId}-`),
  );
  try {
    await ghText([
      "run",
      "download",
      runId,
      "--repo",
      repository,
      "--name",
      artifactName,
      "--dir",
      downloadDirectory,
    ]);
    const pullRequest =
      run.event === "pull_request"
        ? await pullRequestOf(repository, run)
        : undefined;
    const source: RecordSource = {
      event: run.event,
      branch: run.head_branch,
      sha: run.head_sha,
      ...(run.head_commit && {
        commitMessage: run.head_commit.message.split("\n")[0],
      }),
      ...(pullRequest && { pullRequest }),
      runId,
      runUrl: run.html_url,
    };
    const record = createRecord(await loadReports(downloadDirectory), source);
    const outputPath = path.join(outputDirectory, recordFileName(record));
    await writeFile(outputPath, `${JSON.stringify(record, null, 2)}\n`);
    return outputPath;
  } finally {
    await rm(downloadDirectory, { recursive: true, force: true });
  }
}

/**
 * Converts every unexpired Lighthouse artifact into a record in
 * `outputDirectory`. Runs that already have a record there are skipped, so
 * repeated calls only download new artifacts.
 */
export async function backfillFromArtifacts(
  outputDirectory: string,
  log: (message: string) => void = console.error,
) {
  await mkdir(outputDirectory, { recursive: true });
  const existing = await readdir(outputDirectory);
  const { nameWithOwner: repository } = await gh<{ nameWithOwner: string }>([
    "repo",
    "view",
    "--json",
    "nameWithOwner",
  ]);
  const runIds = [
    ...new Set(
      (
        await ghText([
          "api",
          "--paginate",
          `repos/${repository}/actions/artifacts?name=${artifactName}&per_page=100`,
          "--jq",
          ".artifacts[] | select(.expired | not) | .workflow_run.id",
        ])
      )
        .split("\n")
        .filter(Boolean),
    ),
  ].filter(
    (runId) => !existing.some((file) => file.endsWith(`-${runId}.json`)),
  );

  log(`Downloading ${runIds.length} new Lighthouse artifact(s)...`);
  const queue = [...runIds];
  const worker = async () => {
    for (let runId = queue.shift(); runId; runId = queue.shift()) {
      try {
        log(
          `  ${path.basename(await recordRun(repository, runId, outputDirectory))}`,
        );
      } catch (cause) {
        log(
          `  Skipped run ${runId}: ${cause instanceof Error ? cause.message.trim() : cause}`,
        );
      }
    }
  };
  await Promise.all(Array.from({ length: parallelDownloads }, worker));
}
