import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { DEFAULT_LINK_PREVIEW_PUBLIC_PATH } from "../src/lib/link-preview/constants.ts";

type WranglerConfig = { assets?: { run_worker_first?: boolean | string[] } };

function readWranglerConfig(): WranglerConfig {
  const { config, error } = ts.parseConfigFileTextToJson(
    "wrangler.jsonc",
    readFileSync("wrangler.jsonc", "utf8"),
  );
  if (error) throw new Error("wrangler.jsonc could not be parsed");
  return config as WranglerConfig;
}

function globToRegExp(pattern: string): RegExp {
  const source = pattern
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${source}$`);
}

/**
 * Whether Cloudflare invokes the Worker before looking for a static asset.
 * A path runs the Worker first when it matches a pattern and no `!` exclusion.
 */
function runsWorkerFirst(pathname: string, config: WranglerConfig): boolean {
  const rule = config.assets?.run_worker_first ?? false;
  if (typeof rule === "boolean") return rule;
  const matches = (pattern: string) => globToRegExp(pattern).test(pathname);
  const excluded = rule
    .filter((pattern) => pattern.startsWith("!"))
    .some((pattern) => matches(pattern.slice(1)));
  return (
    !excluded &&
    rule.filter((pattern) => !pattern.startsWith("!")).some(matches)
  );
}

describe("run_worker_first", () => {
  const config = readWranglerConfig();

  // Link preview images are emitted during the build, so SvelteKit's manifest
  // does not list them and the Worker would answer 404 instead of the asset.
  it("serves generated link preview images straight from assets", () => {
    expect(
      runsWorkerFirst(
        `${DEFAULT_LINK_PREVIEW_PUBLIC_PATH}/0123abcd-aHR0cHM6Ly9leGFt.webp`,
        config,
      ),
    ).toBe(false);
  });

  it("serves build output and fonts straight from assets", () => {
    expect(runsWorkerFirst("/_app/immutable/entry/start.js", config)).toBe(
      false,
    );
    expect(runsWorkerFirst("/fonts/michroma.ttf", config)).toBe(false);
  });

  // Markdown negotiation in hooks.server.ts only works if these reach the Worker.
  it("keeps negotiable pages behind the Worker", () => {
    for (const pathname of [
      "/",
      "/notes",
      "/notes/like-button",
      "/markdown/notes/like-button.md",
    ]) {
      expect(runsWorkerFirst(pathname, config), pathname).toBe(true);
    }
  });

  it("detects the configuration that caused link preview 404s", () => {
    expect(
      runsWorkerFirst(`${DEFAULT_LINK_PREVIEW_PUBLIC_PATH}/image.webp`, {
        assets: { run_worker_first: ["/*", "!/_app/*", "!/fonts/*"] },
      }),
    ).toBe(true);
  });
});
