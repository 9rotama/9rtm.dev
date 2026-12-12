/** Types and constants shared by the editor page and its dev-server API. */

export const NOTE_EDITOR_API_BASE = "/__note-editor/api";
export const NOTE_EDITOR_HEADER = "x-note-editor";
export const NOTE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type NoteSummary = {
  slug: string;
  title: string;
  updatedAt: number;
};

export type NoteFile = {
  slug: string;
  source: string;
  /** SHA-256 of `source`, sent back on save to detect edits made elsewhere. */
  version: string;
};

export type SaveConflict = {
  error: string;
  source: string;
  version: string;
};

export type MediaUploadResult = {
  url: string;
  snippet: string;
  dryRun: boolean;
};
