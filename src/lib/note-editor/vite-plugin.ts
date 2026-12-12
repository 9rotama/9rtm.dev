import type { Plugin } from "vite";
import { createNoteEditorMiddleware } from "./server.ts";

const EDITOR_PAGE = /\/src\/routes\/editor\/.*\+page\.svelte$/;

/**
 * Serves the note editor API from the Vite dev server. It runs in Node
 * rather than as a SvelteKit endpoint because dev SSR may run in workerd,
 * which cannot write to contents/notes.
 */
export function noteEditorApiPlugin(): Plugin {
  return {
    name: "note-editor-api",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(
        createNoteEditorMiddleware({ root: server.config.root }),
      );
    },
  };
}

/**
 * Build-only: the editor route answers 404 in production anyway, but its
 * page would still pull CodeMirror into the client assets. Replacing the
 * page keeps it out of the build.
 */
export function excludeNoteEditorPagePlugin(): Plugin {
  return {
    name: "exclude-note-editor-page",
    enforce: "pre",
    apply: "build",
    load(id) {
      const [file] = id.split("?");
      if (EDITOR_PAGE.test(file)) return "<p>not available</p>";
    },
  };
}
