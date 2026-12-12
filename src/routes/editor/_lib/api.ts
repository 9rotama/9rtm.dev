import {
  NOTE_EDITOR_API_BASE,
  NOTE_EDITOR_HEADER,
  type MediaUploadResult,
  type NoteFile,
  type NoteSummary,
  type SaveConflict,
} from "#lib/note-editor/shared.ts";

export class SaveConflictError extends Error {
  constructor(readonly conflict: SaveConflict) {
    super(conflict.error);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${NOTE_EDITOR_API_BASE}${path}`, {
    ...init,
    headers: { [NOTE_EDITOR_HEADER]: "1", ...init.headers },
  });
  const body = (await response.json()) as Record<string, unknown>;
  if (response.status === 409 && "source" in body) {
    throw new SaveConflictError(body as SaveConflict);
  }
  if (!response.ok) {
    throw new Error(
      typeof body.error === "string" ? body.error : response.statusText,
    );
  }
  return body as T;
}

const json = (body: unknown): RequestInit => ({
  body: JSON.stringify(body),
  headers: { "content-type": "application/json" },
});

export async function listNotes(): Promise<NoteSummary[]> {
  return (await request<{ notes: NoteSummary[] }>("/notes")).notes;
}

export function getNote(slug: string): Promise<NoteFile> {
  return request(`/notes/${encodeURIComponent(slug)}`);
}

export function saveNote(
  slug: string,
  source: string,
  baseVersion: string,
): Promise<NoteFile> {
  return request(`/notes/${encodeURIComponent(slug)}`, {
    method: "PUT",
    ...json({ source, baseVersion }),
  });
}

export function createNote(slug: string): Promise<NoteFile> {
  return request("/notes", { method: "POST", ...json({ slug }) });
}

function readVideoSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve({ width: video.videoWidth, height: video.videoHeight });
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("動画のサイズを読み取れませんでした"));
    };
    video.src = url;
  });
}

export async function uploadMedia(
  slug: string,
  file: File,
): Promise<MediaUploadResult> {
  const params = new URLSearchParams({ slug, name: file.name });
  if (file.type.startsWith("video/")) {
    const { width, height } = await readVideoSize(file);
    params.set("width", String(width));
    params.set("height", String(height));
  }
  return request(`/upload?${params}`, { method: "POST", body: file });
}
