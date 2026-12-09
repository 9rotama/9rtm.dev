import { readFile } from "node:fs/promises";
import { load } from "js-yaml";
import type { Plugin } from "vite";

const NOTE_FILE = /\/contents\/notes\/[^/]+\.md$/;

// content.ts globs every note eagerly, and its loaders run in the browser
// too, so filtering by `published` at runtime still bundles drafts into the
// client JS. Swapping the module out at load time keeps them out of the
// build entirely.
export const UNPUBLISHED_NOTE_STUB = `---
title: ""
emoji: ""
published_at: "1970-01-01"
published: false
---
`;

export function isUnpublishedNote(source: string): boolean {
  const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1];
  if (frontmatter === undefined) return false;
  // Matching the `published: false` text would miss valid YAML such as a
  // trailing comment, letting a draft through. Read it the way mdsvex does
  // (js-yaml's safe schema) so both agree on what counts as unpublished.
  const data = load(frontmatter);
  return (
    typeof data === "object" &&
    data !== null &&
    "published" in data &&
    data.published === false
  );
}

/**
 * Returns the replacement module for an unpublished note, or undefined when
 * the id is not a note or the note is published.
 */
export async function loadUnpublishedNoteStub(
  id: string,
  read: (file: string) => Promise<string> = (file) => readFile(file, "utf8"),
): Promise<string | undefined> {
  const [file, query = ""] = id.split("?");
  if (!NOTE_FILE.test(file)) return undefined;
  if (!isUnpublishedNote(await read(file))) return undefined;
  return new URLSearchParams(query).has("raw")
    ? 'export default "";'
    : UNPUBLISHED_NOTE_STUB;
}

/** Build-only: dev keeps unpublished notes so drafts can be previewed. */
export function excludeUnpublishedNotesPlugin(): Plugin {
  return {
    name: "exclude-unpublished-notes",
    enforce: "pre",
    apply: "build",
    load(id) {
      return loadUnpublishedNoteStub(id);
    },
  };
}
