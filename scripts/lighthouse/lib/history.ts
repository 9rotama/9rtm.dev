import { execFile } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { recordsDirectory, type LighthouseRecord } from "./record.ts";

const execFileAsync = promisify(execFile);

export const dataBranch = "lighthouse-data";

const git = async (args: string[], cwd: string) =>
  (await execFileAsync("git", args, { cwd, maxBuffer: 64 * 1024 * 1024 }))
    .stdout;

export async function fetchDataBranch(cwd: string): Promise<string> {
  const ref = `refs/remotes/origin/${dataBranch}`;
  await git(
    ["fetch", "--quiet", "origin", `+refs/heads/${dataBranch}:${ref}`],
    cwd,
  );
  return ref;
}

export async function readRecordsFromGit(
  ref: string,
  cwd: string,
): Promise<LighthouseRecord[]> {
  const files = (
    await git(
      ["ls-tree", "-r", "--name-only", ref, "--", recordsDirectory],
      cwd,
    )
  )
    .split("\n")
    .filter((file) => file.endsWith(".json"));
  return sortRecords(
    await Promise.all(
      files.map(
        async (file) =>
          JSON.parse(
            await git(["show", `${ref}:${file}`], cwd),
          ) as LighthouseRecord,
      ),
    ),
  );
}

export async function readRecordsFromDirectory(
  directory: string,
): Promise<LighthouseRecord[]> {
  const files = (await readdir(directory)).filter((file) =>
    file.endsWith(".json"),
  );
  return sortRecords(
    await Promise.all(
      files.map(
        async (file) =>
          JSON.parse(
            await readFile(path.join(directory, file), "utf8"),
          ) as LighthouseRecord,
      ),
    ),
  );
}

// Files in an unknown format are skipped so that a future schema cannot break older readers.
export const sortRecords = (records: LighthouseRecord[]) =>
  records
    .filter((record) => record.schemaVersion === 1)
    .sort((left, right) => left.measuredAt.localeCompare(right.measuredAt));
