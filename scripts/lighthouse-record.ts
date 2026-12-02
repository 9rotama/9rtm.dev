import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  createRecord,
  recordFileName,
  sourceFromGitHubEnv,
} from "./lighthouse/record.ts";
import { loadReports } from "./lighthouse/report.ts";

const [outputDirectory] = process.argv.slice(2);
if (!outputDirectory) {
  console.error("Usage: node scripts/lighthouse-record.ts <output-directory>");
  process.exit(1);
}

const record = createRecord(
  await loadReports(".lighthouseci"),
  sourceFromGitHubEnv(process.env),
);
const outputPath = path.join(outputDirectory, recordFileName(record));
await mkdir(outputDirectory, { recursive: true });
await writeFile(outputPath, `${JSON.stringify(record, null, 2)}\n`);
console.log(outputPath);
