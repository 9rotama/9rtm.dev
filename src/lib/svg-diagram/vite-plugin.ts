import path from "node:path";
import type { Plugin } from "vite";

/**
 * Diagram SVGs are read by a rehype plugin, not imported, so Vite does not
 * know which Markdown modules depend on them. Re-transform the notes that
 * sit next to an edited SVG so the change shows up without a restart.
 */
export function inlineSvgHmrPlugin(): Plugin {
  return {
    name: "inline-svg-diagram-hmr",
    apply: "serve",
    handleHotUpdate({ file, server }) {
      if (!file.endsWith(".svg")) return;
      const affected = [...server.moduleGraph.idToModuleMap.values()].filter(
        (module) =>
          module.file?.endsWith(".md") &&
          file.startsWith(path.dirname(module.file) + path.sep),
      );
      if (affected.length === 0) return;
      for (const module of affected)
        server.moduleGraph.invalidateModule(module);
      return affected;
    },
  };
}
