import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { renderAnalysisPage } from "./lighthouse/analysis/page.ts";
import { backfillFromArtifacts } from "./lighthouse/backfill.ts";
import {
  dataBranch,
  fetchDataBranch,
  readRecordsFromDirectory,
  readRecordsFromGit,
} from "./lighthouse/history.ts";

const outputDirectory = ".lighthouse-analysis";

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    dir: { type: "string" },
    out: { type: "string", default: `${outputDirectory}/index.html` },
    "no-open": { type: "boolean", default: false },
  },
});

async function readRecords() {
  if (values.dir) return readRecordsFromDirectory(values.dir);
  const cwd = process.cwd();
  const ref = await fetchDataBranch(cwd).catch(() => undefined);
  if (ref) return readRecordsFromGit(ref, cwd);

  // Until the workflow has created the data branch, the only history is in
  // the artifacts that GitHub keeps for 14 days.
  console.error(
    `The ${dataBranch} branch does not exist on origin yet. Reading Lighthouse artifacts instead.`,
  );
  const cacheDirectory = path.join(outputDirectory, "artifact-records");
  await backfillFromArtifacts(cacheDirectory);
  return readRecordsFromDirectory(cacheDirectory);
}

function openInBrowser(file: string) {
  const [command, ...args] =
    process.platform === "darwin"
      ? ["open", file]
      : process.platform === "win32"
        ? ["cmd", "/c", "start", "", file]
        : ["xdg-open", file];
  execFile(command, args, (error) => {
    if (error) console.error(`Could not open the page: ${error.message}`);
  });
}

const records = await readRecords();
const outputPath = path.resolve(values.out);
await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, await renderAnalysisPage(records));
console.log(`${records.length} record(s) → ${outputPath}`);
if (!values["no-open"]) openInBrowser(outputPath);
