/**
 * Every inline script the pages emit themselves. The CSP (src/lib/csp.ts)
 * allows exactly these by hash, so each one must be a fixed string: anything
 * built at runtime or by the bundler would change its hash.
 */

/**
 * Sets the color mode before first paint, mirroring mode-watcher's
 * `setInitialMode` with this site's options (the `dark` class, default
 * "system"). mode-watcher's own head script comes from
 * `setInitialMode.toString()`, whose text depends on the bundler output.
 */
export const THEME_INIT_SCRIPT =
  '(()=>{const r=document.documentElement;const m=localStorage.getItem("mode-watcher-mode")??"system";const l=m==="light"||(m==="system"&&matchMedia("(prefers-color-scheme: light)").matches);r.classList.toggle("dark",!l);r.style.colorScheme=l?"light":"dark";localStorage.setItem("mode-watcher-mode",m)})()';

export const NOTES_TAG_PREFILTER_STYLE_ID = "notes-tag-prefilter";

/** Hides notes that do not match `?tag=` before the prerendered list paints. */
export const NOTES_TAG_PREFILTER_SCRIPT = `(()=>{const t=new URLSearchParams(location.search).get("tag");if(!t)return;const s=document.createElement("style");s.id=${JSON.stringify(NOTES_TAG_PREFILTER_STYLE_ID)};s.textContent='[data-note-tags]:not([data-note-tags*="'+CSS.escape(JSON.stringify(t))+'"]){display:none}';document.head.append(s)})()`;

export const INLINE_SCRIPTS = [THEME_INIT_SCRIPT, NOTES_TAG_PREFILTER_SCRIPT];
