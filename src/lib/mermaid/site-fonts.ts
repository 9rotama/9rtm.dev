import { readFileSync } from "node:fs";

const APP_CSS = new URL("../../app.css", import.meta.url);

/**
 * pele measures label widths from a font-family string at build time, while
 * the page renders with --font-body / --font-code from app.css. Copying the
 * stacks here let them drift (the fallback faces went missing once), so they
 * are read from the CSS itself.
 */
export function readSiteFontStack(name: "font-body" | "font-code"): string {
  const css = readFileSync(APP_CSS, "utf8");
  const value = css.match(new RegExp(`--${name}:([^;]+);`))?.[1];
  if (!value) throw new Error(`--${name} is not defined in src/app.css`);
  return value.replace(/\s+/g, " ").trim();
}
