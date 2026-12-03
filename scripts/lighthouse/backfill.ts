import { backfillFromArtifacts } from "./lib/backfill.ts";

const [outputDirectory] = process.argv.slice(2).filter((arg) => arg !== "--");
if (!outputDirectory) {
  console.error("Usage: pnpm lighthouse:backfill <output-directory>");
  process.exit(1);
}

await backfillFromArtifacts(outputDirectory);
