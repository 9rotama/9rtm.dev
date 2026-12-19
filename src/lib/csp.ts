import { createHash } from "node:crypto";
import type { Config } from "@sveltejs/kit/vite";
import { INLINE_SCRIPTS } from "./inline-scripts.ts";

type Csp = NonNullable<Config["csp"]>;

export function sha256Source(script: string): `sha256-${string}` {
  return `sha256-${createHash("sha256").update(script, "utf8").digest("base64")}`;
}

/**
 * CSP for every page. SvelteKit adds hashes (prerendered pages, sent as a
 * <meta> tag) or nonces (dynamic pages, sent as a header) for the inline
 * scripts it emits itself; ours are listed in INLINE_SCRIPTS.
 *
 * style-src is left open on purpose: note figures ship their own <style> in
 * a shadow root and elements carry style attributes.
 */
export const csp: Csp = {
  mode: "auto",
  directives: {
    "script-src": ["self", ...INLINE_SCRIPTS.map(sha256Source)],
    "object-src": ["none"],
    "base-uri": ["none"],
    "form-action": ["self"],
    // Ignored in <meta>; prerendered pages get it from withFrameProtection.
    // "self" rather than "none": the dev-only note editor previews notes in a
    // same-origin iframe.
    "frame-ancestors": ["self"],
  },
};
