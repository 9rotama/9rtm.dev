import { createHash } from "node:crypto";
import { readFile, readdir, stat, writeFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import {
  uploadObjectToR2,
  type UploadObject,
} from "../../../scripts/media/common.ts";
import { handleMediaUpload } from "../../../scripts/media/gui.ts";
import {
  NOTE_EDITOR_API_BASE,
  NOTE_EDITOR_HEADER,
  NOTE_SLUG_PATTERN,
  type NoteFile,
  type NoteSummary,
  type SaveConflict,
} from "./shared.ts";

const maxNoteBytes = 2 * 1024 * 1024;

export type NoteEditorOptions = {
  root: string;
  uploadObject?: UploadObject;
  /** Injected so tests can pin the date written into new notes. */
  today?: () => Date;
};

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly body?: unknown,
  ) {
    super(message);
  }
}

export function noteVersion(source: string): string {
  return createHash("sha256").update(source).digest("hex");
}

export function createNoteTemplate(today: Date): string {
  const date = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
  return [
    "---",
    'title: ""',
    'emoji: "📝"',
    `published_at: ${date}`,
    "published: false",
    "tags: []",
    "---",
    "",
    "",
  ].join("\n");
}

function readTitle(source: string): string {
  // 一覧の表示名にだけ使う。読み違えても編集内容には影響しないので YAML パーサーは使わない
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source)?.[1] ?? "";
  const title = /^title:\s*(.*)$/m.exec(frontmatter)?.[1]?.trim() ?? "";
  return title.replace(/^(["'])(.*)\1$/, "$2");
}

function notesDirectory(root: string) {
  return path.join(root, "contents", "notes");
}

function notePath(root: string, slug: string): string {
  // パターンで "/" や ".." を弾いてから組み立てるので、notes の外は指せない
  if (!NOTE_SLUG_PATTERN.test(slug)) {
    throw new HttpError(
      400,
      "Slug must be lowercase letters, digits and hyphens.",
    );
  }
  return path.join(notesDirectory(root), `${slug}.md`);
}

async function readNoteSource(file: string): Promise<string | undefined> {
  try {
    return await readFile(file, "utf8");
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw cause;
  }
}

export async function listNotes(root: string): Promise<NoteSummary[]> {
  const directory = notesDirectory(root);
  const entries = await readdir(directory, { withFileTypes: true });
  const notes = await Promise.all(
    entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
      .map(async (entry) => {
        const file = path.join(directory, entry.name);
        const [source, info] = await Promise.all([
          readFile(file, "utf8"),
          stat(file),
        ]);
        return {
          slug: entry.name.replace(/\.md$/, ""),
          title: readTitle(source),
          updatedAt: info.mtimeMs,
        };
      }),
  );
  return notes.sort((left, right) => right.updatedAt - left.updatedAt);
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += (chunk as Buffer).length;
    if (size > maxNoteBytes) {
      throw new HttpError(413, `Body is larger than ${maxNoteBytes} bytes.`);
    }
    chunks.push(chunk as Buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "Body must be JSON.");
  }
}

function sendJson(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, {
    "content-type": "application/json",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify(body));
}

function assertTrustedRequest(request: IncomingMessage) {
  const host = request.headers.host ?? "";
  // vite.config の allowedHosts: true で Host 検査が外れているため、DNS rebinding をここで防ぐ
  if (!/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host)) {
    throw new HttpError(403, "Forbidden host.");
  }
  // カスタムヘッダーを必須にして、他サイトのフォームや no-cors fetch からの単純リクエストを通さない
  if (request.headers[NOTE_EDITOR_HEADER] !== "1") {
    throw new HttpError(403, "Missing editor header.");
  }
  // Vite の CORS は別ポートの localhost も許すので、送信元はエディタ自身のオリジンに限る
  const origin = request.headers.origin;
  if (origin !== undefined && origin !== `http://${host}`) {
    throw new HttpError(403, "Forbidden origin.");
  }
}

const noteLocks = new Map<string, Promise<unknown>>();

/** Runs `task` after every earlier task for the same file has settled. */
function withNoteLock<T>(file: string, task: () => Promise<T>): Promise<T> {
  const previous = noteLocks.get(file) ?? Promise.resolve();
  const run = previous.then(task, task);
  const settled = run.catch(() => undefined);
  noteLocks.set(file, settled);
  void settled.then(() => {
    if (noteLocks.get(file) === settled) noteLocks.delete(file);
  });
  return run;
}

async function saveNote(
  root: string,
  slug: string,
  body: unknown,
): Promise<NoteFile> {
  const { source, baseVersion } = (body ?? {}) as Record<string, unknown>;
  if (typeof source !== "string" || typeof baseVersion !== "string") {
    throw new HttpError(400, "source and baseVersion are required.");
  }
  const file = notePath(root, slug);
  // 読む・比べる・書くの間に同じ記事への保存が割り込むと、両方が同じ版を見て成功し、片方の内容が消える
  return withNoteLock(file, () =>
    writeIfUnchanged(slug, file, source, baseVersion),
  );
}

async function writeIfUnchanged(
  slug: string,
  file: string,
  source: string,
  baseVersion: string,
): Promise<NoteFile> {
  const current = await readNoteSource(file);
  if (current === undefined) throw new HttpError(404, "Note not found.");
  // 別のエディタで書き換えられた内容を黙って上書きしない
  if (noteVersion(current) !== baseVersion) {
    const conflict: SaveConflict = {
      error: "The note changed on disk.",
      source: current,
      version: noteVersion(current),
    };
    throw new HttpError(409, conflict.error, conflict);
  }
  if (source !== current) await writeFile(file, source);
  return { slug, source, version: noteVersion(source) };
}

async function createNote(
  root: string,
  body: unknown,
  today: Date,
): Promise<NoteFile> {
  const { slug } = (body ?? {}) as Record<string, unknown>;
  if (typeof slug !== "string") throw new HttpError(400, "slug is required.");
  const file = notePath(root, slug);
  const source = createNoteTemplate(today);
  try {
    await writeFile(file, source, { flag: "wx" });
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === "EEXIST") {
      throw new HttpError(409, `${slug}.md already exists.`);
    }
    throw cause;
  }
  return { slug, source, version: noteVersion(source) };
}

/**
 * Connect-style middleware for the note editor API. It only answers paths
 * under NOTE_EDITOR_API_BASE and passes everything else on.
 */
export function createNoteEditorMiddleware(options: NoteEditorOptions) {
  const uploadObject = options.uploadObject ?? uploadObjectToR2;
  const today = options.today ?? (() => new Date());

  return async (
    request: IncomingMessage,
    response: ServerResponse,
    next: () => void,
  ) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (!url.pathname.startsWith(`${NOTE_EDITOR_API_BASE}/`)) {
      next();
      return;
    }
    const route = url.pathname.slice(NOTE_EDITOR_API_BASE.length);
    const method = request.method ?? "GET";

    try {
      assertTrustedRequest(request);

      if (method === "GET" && route === "/notes") {
        sendJson(response, 200, { notes: await listNotes(options.root) });
        return;
      }
      if (method === "POST" && route === "/notes") {
        const note = await createNote(
          options.root,
          await readJson(request),
          today(),
        );
        sendJson(response, 201, note);
        return;
      }
      const noteMatch = /^\/notes\/([^/]+)$/.exec(route);
      if (noteMatch) {
        const slug = decodeURIComponent(noteMatch[1]);
        if (method === "GET") {
          const source = await readNoteSource(notePath(options.root, slug));
          if (source === undefined) {
            throw new HttpError(404, "Note not found.");
          }
          const note: NoteFile = { slug, source, version: noteVersion(source) };
          sendJson(response, 200, note);
          return;
        }
        if (method === "PUT") {
          sendJson(
            response,
            200,
            await saveNote(options.root, slug, await readJson(request)),
          );
          return;
        }
      }
      if (method === "POST" && route === "/upload") {
        sendJson(
          response,
          200,
          await handleMediaUpload(request, url.searchParams, uploadObject),
        );
        return;
      }
      throw new HttpError(404, "Not found.");
    } catch (cause) {
      if (cause instanceof HttpError) {
        sendJson(
          response,
          cause.status,
          cause.body ?? { error: cause.message },
        );
        return;
      }
      sendJson(response, 400, {
        error: cause instanceof Error ? cause.message : String(cause),
      });
    }
  };
}
