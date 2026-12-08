import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { escapeSvelte, mdsvex } from "mdsvex";
import path from "node:path";
import { fileURLToPath } from "node:url";
import rehypeSlug from "rehype-slug";
import rehypeUnwrapImages from "rehype-unwrap-images";
import remarkGfm from "remark-gfm";
import { createHighlighter } from "shiki";
import rehypeLinkPreview from "./src/lib/link-preview/rehype-link-preview.ts";
import { renderMermaidMarkup } from "./src/lib/mermaid/render-mermaid.ts";
import rehypeInlineSvg from "./src/lib/svg-diagram/rehype-inline-svg.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const highlighter = await createHighlighter({
  themes: ["github-dark", "github-light"],
  langs: [
    "javascript",
    "typescript",
    "svelte",
    "html",
    "xml",
    "css",
    "json",
    "markdown",
    "bash",
    "shell",
    "yaml",
    "dockerfile",
  ],
});

/** @type {import('mdsvex').MdsvexOptions} */
const mdsvexOptions = {
  extensions: [".md"],
  layout: {
    _: path.join(__dirname, "src/components/mdsvex/layout.svelte"),
  },
  remarkPlugins: [remarkGfm],
  rehypePlugins: [
    // @ts-expect-error mdsvex still uses unified 9 types; these plugins accept HAST roots.
    rehypeSlug,
    // @ts-expect-error mdsvex still uses unified 9 types; these plugins accept HAST roots.
    rehypeUnwrapImages,
    // Runs after unwrapping so standalone diagrams become <figure> at the root.
    rehypeInlineSvg(),
    rehypeLinkPreview({
      baseUrl: process.env.PUBLIC_BASE_URL || "https://9rtm.dev",
    }),
  ],
  highlight: {
    highlighter: async (code, lang = "text") => {
      lang ??= "text";
      if (lang === "mermaid") {
        return renderMermaidMarkup(code);
      }
      // "javascript:example.js" → ["javascript", "example.js"]
      const colonIndex = lang.indexOf(":");
      const hasFilename = colonIndex !== -1;
      const actualLang = hasFilename ? lang.slice(0, colonIndex) : lang;
      const filename = hasFilename ? lang.slice(colonIndex + 1) : undefined;

      const html = escapeSvelte(
        highlighter.codeToHtml(code, {
          lang: actualLang === "svg" ? "xml" : actualLang,
          themes: {
            light: "github-light",
            dark: "github-dark",
          },
          defaultColor: false,
          structure: "inline",
        }),
      );
      const escapedCode = code
        .replace(/\\/g, "\\\\")
        .replace(/`/g, "\\`")
        .replace(/\$/g, "\\$")
        .replace(/{/g, "\\{");
      const filenameAttr = filename ? ` filename="${filename}"` : "";
      return `<Components.CodeBlock lang="${actualLang}"${filenameAttr} code={\`${escapedCode}\`}>{@html \`${html}\` }</Components.CodeBlock>`;
    },
  },
};

/** @type {import('@sveltejs/kit/vite').Config} */
const config = {
  extensions: [".svelte", ".md"],
  // Consult https://svelte.dev/docs/kit/integrations
  // for more information about preprocessors
  preprocess: [vitePreprocess(), mdsvex(mdsvexOptions)],
};

export default config;
