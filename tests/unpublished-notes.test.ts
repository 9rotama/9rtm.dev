import { expect, it } from "vitest";
import {
  isUnpublishedNote,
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

it("detects published: false in the frontmatter only", () => {
  expect(isUnpublishedNote(draft)).toBe(true);
  expect(isUnpublishedNote(published)).toBe(false);
  expect(isUnpublishedNote("本文に published: false と書いただけ")).toBe(false);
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
