import { readFile } from "node:fs/promises";
import { compile } from "mdsvex";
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

export async function isPublishedNote(source: string): Promise<boolean> {
  // Not a regex plus a YAML parser: each rule copied from mdsvex (fences, BOM,
  // leading blank lines, YAML spelling) is a place to drift from it, and any
  // drift lets a draft through. Asking mdsvex itself keeps both in agreement.
  const result = await compile(source, { highlight: false });
  const fm = result?.data?.fm as { published?: unknown } | undefined;
  // Not `published === false`: a note whose frontmatter mdsvex cannot read is
  // never listed either, so it is excluded rather than shipped as plain text.
  return fm?.published === true;
}

/**
 * Returns the replacement module for a note that is not published, or
 * undefined when the id is not a note or the note is published.
 */
export async function loadUnpublishedNoteStub(
  id: string,
  read: (file: string) => Promise<string> = (file) => readFile(file, "utf8"),
): Promise<string | undefined> {
  const [file, query = ""] = id.split("?");
  if (!NOTE_FILE.test(file)) return undefined;
  if (await isPublishedNote(await read(file))) return undefined;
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
