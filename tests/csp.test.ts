import { createHash } from "node:crypto";
import { glob, readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { csp } from "../src/lib/csp.ts";
import { withFrameProtection } from "../src/lib/frame-protection.ts";
import * as inlineScripts from "../src/lib/inline-scripts.ts";

const scriptSrc = csp.directives?.["script-src"] ?? [];

describe("csp", () => {
  it("allows each inline script by the hash of its exact text", () => {
    for (const script of inlineScripts.INLINE_SCRIPTS) {
      const hash = createHash("sha256").update(script).digest("base64");
      expect(scriptSrc).toContain(`sha256-${hash}`);
    }
  });

  it("allows nothing beyond same-origin scripts and those hashes", () => {
    expect(scriptSrc).toEqual([
      "self",
      ...inlineScripts.INLINE_SCRIPTS.map(() =>
        expect.stringMatching(/^sha256-/),
      ),
    ]);
    expect(csp.directives?.["object-src"]).toEqual(["none"]);
    expect(csp.directives?.["base-uri"]).toEqual(["none"]);
  });

  it("only inlines scripts that are listed in INLINE_SCRIPTS", async () => {
    const listed = new Set(
      Object.entries(inlineScripts)
        .filter(([, value]) =>
          (inlineScripts.INLINE_SCRIPTS as unknown[]).includes(value),
        )
        .map(([name]) => name),
    );
    const found: string[] = [];
    for await (const file of glob("src/**/*.svelte")) {
      const source = await readFile(file, "utf8");
      for (const match of source.matchAll(/<script>["'`]\s*\+\s*([\w.]+)/g)) {
        found.push(`${file}: ${match[1]}`);
        expect(listed, `${file} inlines ${match[1]}`).toContain(match[1]);
      }
    }
    expect(found.length).toBeGreaterThanOrEqual(2);
  });
});

describe("withFrameProtection", () => {
  it("adds frame-ancestors and X-Frame-Options to HTML responses", () => {
    const response = withFrameProtection(
      new Response("<p>x</p>", {
        headers: { "Content-Type": "text/html; charset=utf-8" },
      }),
    );
    expect(response.headers.get("Content-Security-Policy")).toBe(
      "frame-ancestors 'self'",
    );
    expect(response.headers.get("X-Frame-Options")).toBe("SAMEORIGIN");
  });

  it("keeps an existing CSP header as a separate policy", () => {
    const response = withFrameProtection(
      new Response("<p>x</p>", {
        headers: {
          "Content-Type": "text/html",
          "Content-Security-Policy": "script-src 'self'",
        },
      }),
    );
    expect(response.headers.get("Content-Security-Policy")).toBe(
      "script-src 'self', frame-ancestors 'self'",
    );
  });

  it("leaves non-HTML responses untouched", () => {
    const original = new Response("{}", {
      headers: { "Content-Type": "application/json" },
    });
    expect(withFrameProtection(original)).toBe(original);
  });
});
