import { expect, it } from "vitest";
import {
  isPublishedNote,
  loadUnpublishedNoteStub,
  UNPUBLISHED_NOTE_STUB,
} from "../src/lib/unpublished-notes/vite-plugin.ts";

const draft = `---
title: 下書きのタイトル
emoji: "🧱"
published_at: 2026-12-09
published: false
---

下書きの本文
`;
const published = draft.replace("published: false", "published: true");
const reader = (source: string) => async () => source;

it("treats a note as published only when its frontmatter says published: true", async () => {
  expect(await isPublishedNote(published)).toBe(true);
  expect(await isPublishedNote(draft)).toBe(false);
});

it("reads published: false however the YAML spells it", async () => {
  for (const line of [
    "published: false # not ready",
    "published:   false",
    "published: False",
    'published: !!bool "false"',
    'published: "false"',
  ]) {
    expect(await isPublishedNote(draft.replace("published: false", line))).toBe(
      false,
    );
  }
});

it("reads frontmatter the way mdsvex does: BOM, CRLF, leading blank line and padded closing fence", async () => {
  for (const source of [
    `\uFEFF${published}`,
    published.replaceAll("\n", "\r\n"),
    `\n${published}`,
    published.replace("\n---\n\n", "\n--- \n\n"),
  ]) {
    expect(await isPublishedNote(source)).toBe(true);
  }
});

it("does not treat a note whose frontmatter mdsvex cannot read as published", async () => {
  expect(await isPublishedNote(published.replace(/^---\n/, "--- \n"))).toBe(
    false,
  );
  expect(await isPublishedNote("本文に published: true と書いただけ")).toBe(
    false,
  );
});

it("replaces an unpublished note with a stub that carries none of its content", async () => {
  const stub = await loadUnpublishedNoteStub(
    "/repo/contents/notes/draft.md",
    reader(draft),
  );

  expect(stub).toBe(UNPUBLISHED_NOTE_STUB);
  expect(stub).not.toContain("下書き");
});

it("replaces the ?raw import of an unpublished note with an empty string", async () => {
  const stub = await loadUnpublishedNoteStub(
    "/repo/contents/notes/draft.md?raw",
    reader(draft),
  );

  expect(stub).toBe('export default "";');
});

it("leaves published notes and other files alone", async () => {
  expect(
    await loadUnpublishedNoteStub(
      "/repo/contents/notes/post.md",
      reader(published),
    ),
  ).toBeUndefined();
  expect(
    await loadUnpublishedNoteStub("/repo/src/app.css", reader(draft)),
  ).toBeUndefined();
});
