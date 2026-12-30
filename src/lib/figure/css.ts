import {
  transform,
  transformStyleAttribute,
  type CustomAtRules,
  type Visitor,
} from "lightningcss";
import { ALLOWED_CSS_RULES, FRAGMENT_ID } from "./schema.ts";

type Report = (message: string) => void;

// Lightning CSS re-serializes the CSS, which resolves escapes and comments.
// These checks run on that output: anything that can load a resource, run
// script, or break out of the surrounding <style> element. Resource functions
// also match with a vendor prefix (-webkit-image-set()): a custom property
// keeps them as raw tokens, so they never reach the Url visitor.
const FORBIDDEN_OUTPUT =
  /(?<![\w-])(?:javascript|vbscript|data):|expression\s*\(|-moz-binding|behavior\s*:|(?<![\w-])(?:-[a-z]+-)?(?:image-set|image|element|cross-fade|src)\s*\(|<\/|<!--/i;
const URL_FUNCTION = /url\(\s*(["']?)(.*?)\1\s*\)/gi;

function isFragmentUrl(url: string): boolean {
  return url.startsWith("#") && FRAGMENT_ID.test(url.slice(1));
}

function visitor(report: Report): Visitor<CustomAtRules> {
  return {
    Rule(rule) {
      // Returning nothing keeps the rule as it is.
      if (ALLOWED_CSS_RULES.has(rule.type)) return;
      report(`removed CSS rule @${rule.type}`);
      return [];
    },
    Url(url) {
      if (!isFragmentUrl(url.url)) report(`removed CSS url(${url.url})`);
    },
  };
}

function checkOutput(css: string, report: Report): boolean {
  let ok = true;
  // A url() that Lightning CSS kept as raw tokens (e.g. in a custom
  // property) never reaches the Url visitor, so look at the text as well.
  for (const [, , target] of css.matchAll(URL_FUNCTION)) {
    if (!isFragmentUrl(target)) {
      report(`removed CSS url(${target})`);
      ok = false;
    }
  }
  const forbidden = FORBIDDEN_OUTPUT.exec(css);
  if (forbidden) {
    report(`removed CSS containing "${forbidden[0]}"`);
    ok = false;
  }
  return ok;
}

function run(
  report: Report,
  compile: (visitor: Visitor<CustomAtRules>) => {
    code: Uint8Array;
    warnings: { message: string }[];
  },
): string | null {
  let ok = true;
  const collect: Report = (message) => {
    ok = false;
    report(message);
  };
  let output: string;
  try {
    const result = compile(visitor(collect));
    for (const warning of result.warnings) collect(`CSS: ${warning.message}`);
    output = new TextDecoder().decode(result.code);
  } catch (error) {
    collect(`CSS parse error: ${(error as Error).message}`);
    return null;
  }
  if (!checkOutput(output, collect)) return null;
  return ok ? output : null;
}

/**
 * Parses a figure stylesheet and returns it re-serialized, or `null` when
 * anything had to be rejected (the reasons go to `report`).
 */
export function sanitizeStylesheet(css: string, report: Report): string | null {
  return run(report, (v) =>
    transform({
      filename: "figure.css",
      code: new TextEncoder().encode(css),
      minify: true,
      errorRecovery: true,
      visitor: v,
    }),
  );
}

/** Same as {@link sanitizeStylesheet}, for a `style` attribute. */
export function sanitizeStyleAttribute(
  css: string,
  report: Report,
): string | null {
  return run(report, (v) =>
    transformStyleAttribute({
      filename: "figure.css",
      code: new TextEncoder().encode(css),
      minify: true,
      errorRecovery: true,
      visitor: v,
    }),
  );
}
