import { agentAdapter } from "./scripts/agent-adapter.ts";
import svelteOptions from "./svelte-preprocess.js";
import { enhancedImages } from "@sveltejs/enhanced-img";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";
import { linkPreviewBuildPlugin } from "./src/lib/link-preview/vite-plugin.ts";
import {
  excludeNoteEditorPagePlugin,
  noteEditorApiPlugin,
} from "./src/lib/note-editor/vite-plugin.ts";
import { excludeUnpublishedNotesPlugin } from "./src/lib/unpublished-notes/vite-plugin.ts";
import { csp } from "./src/lib/csp.ts";
import { inlineFigureHmrPlugin } from "./src/lib/figure/vite-plugin.ts";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [
      excludeUnpublishedNotesPlugin(),
      excludeNoteEditorPagePlugin(),
      noteEditorApiPlugin(),
      enhancedImages(),
      tailwindcss(),
      linkPreviewBuildPlugin({ baseUrl: env.PUBLIC_BASE_URL }),
      inlineFigureHmrPlugin(),
      sveltekit({ ...svelteOptions, csp, adapter: agentAdapter() }),
    ],
    ssr: {
      // Bundle Kit's cookie dependency so SSR cannot resolve an unrelated version outside this project.
      noExternal: ["cookie"],
      // Without prebundling, dev SSR transforms these Svelte libraries (and runed) file by file on the first request.
      optimizeDeps: {
        include: ["bits-ui", "mode-watcher"],
      },
    },
    define: {
      __BUILD_TIME__: JSON.stringify(
        new Date().toLocaleDateString("ja-JP", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }),
      ),
    },
    server: {
      allowedHosts: true,
      fs: {
        allow: ["contents"],
      },
    },
  };
});
