import { writeFile } from "node:fs/promises";
import { fetchDataBranch, readRecordsFromGit } from "./lib/history.ts";
import { selectBaseline, type LighthouseRecord } from "./lib/record.ts";
import { loadReports, summarizePages } from "./lib/report.ts";
import { renderSummary } from "./lib/summary.ts";

const reportsDirectory = ".lighthouseci";
const baseSha = process.env.LIGHTHOUSE_BASE_SHA || undefined;
// Set when the workflow also measured the PR base on this runner.
const baseReportsDirectory = process.env.LIGHTHOUSE_BASE_REPORTS || undefined;

async function loadBaseline(): Promise<LighthouseRecord | undefined> {
  try {
    const ref = await fetchDataBranch(process.cwd());
    return selectBaseline(
      await readRecordsFromGit(ref, process.cwd()),
      baseSha,
    );
  } catch (error) {
    // The summary is still useful without a baseline, e.g. offline or before any run was recorded.
    console.error(
      `Skipping the comparison with main: ${error instanceof Error ? error.message : error}`,
    );
    return undefined;
  }
}

const pages = summarizePages(await loadReports(reportsDirectory));
const sameJobBase = baseReportsDirectory
  ? summarizePages(await loadReports(baseReportsDirectory))
  : [];
const { markdown, warnings } = renderSummary(pages, {
  baseline: await loadBaseline(),
  baseSha,
  sameJobBase,
});

if (process.env.GITHUB_STEP_SUMMARY) {
  await writeFile(process.env.GITHUB_STEP_SUMMARY, markdown, { flag: "a" });
}

console.log(markdown);
for (const warning of warnings) {
  console.log(`::warning title=Lighthouse provisional target::${warning}`);
}
