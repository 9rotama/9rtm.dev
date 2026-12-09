import { browser } from "$app/env";

const STORAGE_KEY = "dev:show-unpublished";

function readStored(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Dev-only switch for listing unpublished notes (e.g. test articles), set
 * via /notes?unpublished=1|0. Kept in localStorage rather than an env var so
 * it can be flipped without restarting the dev server, and without adding a
 * control to the page.
 */
export const unpublishedPreview = $state({
  visible: browser && import.meta.env.DEV ? readStored() : false,
});

export function setUnpublishedVisible(visible: boolean) {
  unpublishedPreview.visible = visible;
  try {
    localStorage.setItem(STORAGE_KEY, visible ? "1" : "0");
  } catch {
    // Storage can be unavailable (private mode); the toggle still works
    // for this page view.
  }
}
