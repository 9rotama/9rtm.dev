import { mkdir, mkdtemp, readFile, utimes, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import type { UploadObjectOptions } from "../scripts/media/common.ts";
import {
  createNoteEditorMiddleware,
  noteVersion,
} from "../src/lib/note-editor/server.ts";
import { NOTE_EDITOR_API_BASE } from "../src/lib/note-editor/shared.ts";

let server: Server | undefined;

afterEach(() => {
  server?.close();
  server = undefined;
});

const oldNote = `---
title: "古い記事"
published: true
---

本文
`;

async function startEditor() {
  const root = await mkdtemp(path.join(os.tmpdir(), "9rtm-note-editor-"));
  const notes = path.join(root, "contents", "notes");
  await mkdir(notes, { recursive: true });
  await writeFile(path.join(notes, "old-post.md"), oldNote);
  await writeFile(path.join(notes, "new-post.md"), "---\ntitle: New\n---\n");
  await utimes(path.join(notes, "old-post.md"), 1, 1);

  const uploads: UploadObjectOptions[] = [];
  const middleware = createNoteEditorMiddleware({
    root,
    today: () => new Date(2026, 11, 12),
    uploadObject: async (options) => {
      uploads.push(options);
      return 0;
    },
  });
  server = createServer((request, response) =>
    middleware(request, response, () => {
      response.writeHead(204);
      response.end();
    }),
  );
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const origin = `http://127.0.0.1:${port}`;
  const api = (route: string, init: RequestInit = {}) =>
    fetch(`${origin}${NOTE_EDITOR_API_BASE}${route}`, {
      ...init,
      headers: { "x-note-editor": "1", origin, ...init.headers },
    });
  return { api, origin, notes, uploads };
}

it("passes requests outside the API to the next middleware", async () => {
  const { origin } = await startEditor();
  const response = await fetch(`${origin}/notes/old-post`);
  expect(response.status).toBe(204);
});

it("lists notes with their titles, most recently edited first", async () => {
  const { api } = await startEditor();
  const response = await api("/notes");
  const { notes } = (await response.json()) as {
    notes: { slug: string; title: string }[];
  };
  expect(
    notes.map(({ slug, title }) => ({
      slug,
      title,
    })),
  ).toEqual([
    { slug: "new-post", title: "New" },
    { slug: "old-post", title: "古い記事" },
  ]);
});

it("rejects requests without the editor header", async () => {
  const { origin } = await startEditor();
  const response = await fetch(`${origin}${NOTE_EDITOR_API_BASE}/notes`);
  expect(response.status).toBe(403);
});

it("rejects requests sent from another origin", async () => {
  const { api } = await startEditor();
  const response = await api("/notes/old-post", {
    method: "PUT",
    headers: { origin: "http://localhost:6006" },
    body: JSON.stringify({ source: "x", baseVersion: noteVersion(oldNote) }),
  });
  expect(response.status).toBe(403);
});

it("saves a note when the base version matches the file on disk", async () => {
  const { api, notes } = await startEditor();
  const source = `${oldNote}\n追記\n`;
  const response = await api("/notes/old-post", {
    method: "PUT",
    body: JSON.stringify({ source, baseVersion: noteVersion(oldNote) }),
  });
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ version: noteVersion(source) });
  expect(await readFile(path.join(notes, "old-post.md"), "utf8")).toBe(source);
});

it("refuses to overwrite a note that changed on disk and returns the disk copy", async () => {
  const { api, notes } = await startEditor();
  const onDisk = `${oldNote}\n別のエディタで追記\n`;
  await writeFile(path.join(notes, "old-post.md"), onDisk);
  const response = await api("/notes/old-post", {
    method: "PUT",
    body: JSON.stringify({
      source: "上書き",
      baseVersion: noteVersion(oldNote),
    }),
  });
  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({
    source: onDisk,
    version: noteVersion(onDisk),
  });
  expect(await readFile(path.join(notes, "old-post.md"), "utf8")).toBe(onDisk);
});

it("lets only one of two simultaneous saves from the same version win", async () => {
  const { api, notes } = await startEditor();
  const save = (source: string) =>
    api("/notes/old-post", {
      method: "PUT",
      body: JSON.stringify({ source, baseVersion: noteVersion(oldNote) }),
    });
  const responses = await Promise.all([save("タブA"), save("タブB")]);
  const statuses = responses.map((response) => response.status).sort();
  expect(statuses).toEqual([200, 409]);
  const winner = responses[0].status === 200 ? "タブA" : "タブB";
  expect(await readFile(path.join(notes, "old-post.md"), "utf8")).toBe(winner);
});

it("rejects slugs that could point outside contents/notes", async () => {
  const { api } = await startEditor();
  const response = await api(`/notes/${encodeURIComponent("../package")}`);
  expect(response.status).toBe(400);
});

it("creates an unpublished note dated today and refuses to replace an existing one", async () => {
  const { api, notes } = await startEditor();
  const created = await api("/notes", {
    method: "POST",
    body: JSON.stringify({ slug: "fresh-post" }),
  });
  expect(created.status).toBe(201);
  const source = await readFile(path.join(notes, "fresh-post.md"), "utf8");
  expect(source).toContain("published_at: 2026-12-12\npublished: false");

  const duplicate = await api("/notes", {
    method: "POST",
    body: JSON.stringify({ slug: "old-post" }),
  });
  expect(duplicate.status).toBe(409);
  expect(await readFile(path.join(notes, "old-post.md"), "utf8")).toBe(oldNote);
});

it("uploads media for the note and returns the snippet to insert", async () => {
  const { api, uploads } = await startEditor();
  const response = await api("/upload?slug=old-post&name=shot.png", {
    method: "POST",
    body: "image bytes",
  });
  expect(response.status).toBe(200);
  expect(((await response.json()) as { snippet: string }).snippet).toMatch(
    /^!\[\]\(https:\/\/media\.9rtm\.dev\/notes\/old-post\/shot-[a-f0-9]{12}\.png\)$/,
  );
  expect(uploads).toHaveLength(1);
});
