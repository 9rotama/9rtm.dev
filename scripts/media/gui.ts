import { randomBytes } from "node:crypto";
import {
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import os from "node:os";
import path from "node:path";
import {
  createImageMarkdown,
  createMediaObjectKey,
  createPublicMediaUrl,
  createVideoHtml,
  getMediaMimeType,
  normalizeMediaSlug,
  sha256File,
  uploadObjectToR2,
  type UploadObject,
} from "./common.ts";
import { mediaGuiHtml } from "./gui-page.ts";

const maxUploadBytes = 200 * 1024 * 1024;

export type MediaGuiOptions = {
  root: string;
  token?: string;
  uploadObject?: UploadObject;
};

export type MediaGuiUploadResult = {
  url: string;
  snippet: string;
  dryRun: boolean;
};

export function createMediaGuiToken(): string {
  return randomBytes(24).toString("hex");
}

export async function listNoteSlugs(root: string): Promise<string[]> {
  const notesDirectory = path.join(root, "contents", "notes");
  const entries = await readdir(notesDirectory, { withFileTypes: true });
  const notes = await Promise.all(
    entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
      .map(async (entry) => ({
        slug: entry.name.replace(/\.md$/, ""),
        mtime: (await stat(path.join(notesDirectory, entry.name))).mtimeMs,
      })),
  );
  return notes
    .sort((left, right) => right.mtime - left.mtime)
    .map((note) => note.slug);
}

function parseOptionalDimension(value: string | null, name: string) {
  if (value === null || value === "") return undefined;
  const dimension = Number(value);
  if (!Number.isSafeInteger(dimension) || dimension <= 0) {
    throw new Error(`${name} must be a positive integer.`);
  }
  return dimension;
}

async function readBody(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += (chunk as Buffer).length;
    if (size > maxUploadBytes) {
      throw new Error(`File is larger than ${maxUploadBytes} bytes.`);
    }
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

export async function handleMediaUpload(
  request: IncomingMessage,
  searchParams: URLSearchParams,
  uploadObject: UploadObject,
): Promise<MediaGuiUploadResult> {
  const slug = normalizeMediaSlug(searchParams.get("slug") ?? "");
  const fileName = path.basename(searchParams.get("name") ?? "");
  const mimeType = getMediaMimeType(fileName);
  const isVideo = mimeType.startsWith("video/");
  const width = parseOptionalDimension(searchParams.get("width"), "width");
  const height = parseOptionalDimension(searchParams.get("height"), "height");
  const dryRun = searchParams.get("dryRun") === "1";
  if (isVideo && (width === undefined || height === undefined)) {
    throw new Error("Video files require both width and height.");
  }

  const body = await readBody(request);
  if (body.length === 0) throw new Error("File is empty.");

  // wrangler r2 object put はファイルパスしか受け取らないため、一時ファイルを経由する
  const directory = await mkdtemp(path.join(os.tmpdir(), "9rtm-media-gui-"));
  try {
    const filePath = path.join(directory, fileName);
    await writeFile(filePath, body);

    const objectKey = createMediaObjectKey(
      slug,
      filePath,
      await sha256File(filePath),
    );
    const url = createPublicMediaUrl(objectKey);
    const snippet = isVideo
      ? createVideoHtml(url, width!, height!)
      : createImageMarkdown(searchParams.get("alt") ?? undefined, url);

    if (!dryRun) {
      const exitCode = await uploadObject({ filePath, objectKey, mimeType });
      if (exitCode !== 0) {
        throw new Error(`Wrangler exited with code ${exitCode}.`);
      }
    }
    return { url, snippet, dryRun };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function sendJson(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

const fontMimeTypes: Record<string, string> = {
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
};

async function sendFont(
  response: ServerResponse,
  root: string,
  pathname: string,
) {
  // サイトと同じ見た目にするため static/fonts を流用する。basename だけ使い、外のファイルは読ませない
  const fileName = path.basename(decodeURIComponent(pathname));
  const mimeType = fontMimeTypes[path.extname(fileName)];
  if (!mimeType) {
    sendJson(response, 404, { error: "Not found." });
    return;
  }
  try {
    const font = await readFile(path.join(root, "static", "fonts", fileName));
    response.writeHead(200, { "content-type": mimeType });
    response.end(font);
  } catch {
    sendJson(response, 404, { error: "Not found." });
  }
}

export function createMediaGuiHandler(options: MediaGuiOptions) {
  const token = options.token ?? createMediaGuiToken();
  const uploadObject = options.uploadObject ?? uploadObjectToR2;

  return async (request: IncomingMessage, response: ServerResponse) => {
    try {
      // DNS rebinding で他サイトから叩かれないよう、ループバック以外の Host を拒否する
      const host = request.headers.host ?? "";
      if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) {
        sendJson(response, 403, { error: "Forbidden host." });
        return;
      }
      const url = new URL(request.url ?? "/", `http://${host}`);

      if (request.method === "GET" && url.pathname === "/") {
        response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        response.end(mediaGuiHtml(token));
        return;
      }

      if (request.method === "GET" && url.pathname.startsWith("/fonts/")) {
        await sendFont(response, options.root, url.pathname);
        return;
      }

      if (request.headers["x-media-gui-token"] !== token) {
        sendJson(response, 403, { error: "Invalid token." });
        return;
      }

      if (request.method === "GET" && url.pathname === "/api/slugs") {
        sendJson(response, 200, { slugs: await listNoteSlugs(options.root) });
        return;
      }
      if (request.method === "POST" && url.pathname === "/api/upload") {
        sendJson(
          response,
          200,
          await handleMediaUpload(request, url.searchParams, uploadObject),
        );
        return;
      }
      sendJson(response, 404, { error: "Not found." });
    } catch (cause) {
      sendJson(response, 400, {
        error: cause instanceof Error ? cause.message : String(cause),
      });
    }
  };
}
