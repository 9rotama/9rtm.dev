import { access, mkdir, mkdtemp, utimes, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import {
  createMediaGuiHandler,
  type MediaGuiUploadResult,
} from "../scripts/media/gui.ts";
import type { UploadObjectOptions } from "../scripts/media/common.ts";

const token = "test-token";
let server: Server | undefined;

afterEach(() => {
  server?.close();
  server = undefined;
});

async function startGui({ exitCode = 0 } = {}) {
  const root = await mkdtemp(path.join(os.tmpdir(), "9rtm-media-gui-"));
  const notes = path.join(root, "contents", "notes");
  await mkdir(notes, { recursive: true });
  await writeFile(path.join(notes, "old-post.md"), "");
  await writeFile(path.join(notes, "new-post.md"), "");
  await utimes(path.join(notes, "old-post.md"), 1, 1);
  const fonts = path.join(root, "static", "fonts");
  await mkdir(fonts, { recursive: true });
  await writeFile(path.join(fonts, "body[wght].woff2"), "font bytes");

  const uploads: UploadObjectOptions[] = [];
  server = createServer(
    createMediaGuiHandler({
      root,
      token,
      uploadObject: async (options) => {
        uploads.push(options);
        return exitCode;
      },
    }),
  );
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return { base: `http://127.0.0.1:${port}`, uploads };
}

it("lists note slugs with the most recently edited note first", async () => {
  const { base } = await startGui();
  const response = await fetch(`${base}/api/slugs`, {
    headers: { "x-media-gui-token": token },
  });
  expect(await response.json()).toEqual({ slugs: ["new-post", "old-post"] });
});

it("rejects API requests without the page token", async () => {
  const { base, uploads } = await startGui();
  const response = await fetch(
    `${base}/api/upload?slug=new-post&name=image.png`,
    { method: "POST", body: "image bytes" },
  );
  expect(response.status).toBe(403);
  expect(uploads).toEqual([]);
});

it("uploads an image and returns a Markdown snippet without alt text", async () => {
  const { base, uploads } = await startGui();
  const response = await fetch(
    `${base}/api/upload?slug=new-post&name=${encodeURIComponent("My Shot.png")}`,
    {
      method: "POST",
      headers: { "x-media-gui-token": token },
      body: "image bytes",
    },
  );
  const result = (await response.json()) as MediaGuiUploadResult;
  expect(response.status).toBe(200);
  expect(result.snippet).toMatch(
    /^!\[\]\(https:\/\/media\.9rtm\.dev\/notes\/new-post\/my-shot-[a-f0-9]{12}\.png\)$/,
  );
  expect(uploads).toHaveLength(1);
  expect(uploads[0]).toMatchObject({
    objectKey: expect.stringMatching(/^notes\/new-post\/my-shot-/),
    mimeType: "image/png",
  });
});

it("returns a video snippet but skips R2 on dry-run", async () => {
  const { base, uploads } = await startGui();
  const response = await fetch(
    `${base}/api/upload?slug=new-post&name=cap.webm&width=640&height=360&dryRun=1`,
    {
      method: "POST",
      headers: { "x-media-gui-token": token },
      body: "video bytes",
    },
  );
  const result = (await response.json()) as MediaGuiUploadResult;
  expect(result.dryRun).toBe(true);
  expect(result.snippet).toContain('width="640"\n  height="360"');
  expect(uploads).toEqual([]);
});

it("serves font files from static/fonts but nothing outside it", async () => {
  const { base } = await startGui();
  const font = await fetch(`${base}/fonts/body%5Bwght%5D.woff2`);
  expect(font.status).toBe(200);
  expect(font.headers.get("content-type")).toBe("font/woff2");
  expect(await font.text()).toBe("font bytes");
  const outside = await fetch(`${base}/fonts/..%2F..%2Fpackage.json`);
  expect(outside.status).toBe(404);
});

it("removes the temporary copy after uploading, even when Wrangler fails", async () => {
  const { base, uploads } = await startGui({ exitCode: 17 });
  const response = await fetch(
    `${base}/api/upload?slug=new-post&name=image.png`,
    {
      method: "POST",
      headers: { "x-media-gui-token": token },
      body: "image bytes",
    },
  );
  expect(response.status).toBe(400);
  expect(uploads).toHaveLength(1);
  await expect(access(uploads[0].filePath)).rejects.toThrow();
});
