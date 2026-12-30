import path from "node:path";
import type { EnvironmentModuleNode, Plugin } from "vite";

/**
 * Figure HTML files are read by a rehype plugin, not imported, so Vite does
 * not know which Markdown modules depend on them. Invalidate the notes that
 * sit next to an edited figure in every environment, then reload the page so
 * the figure comes back through the server-rendered declarative shadow root.
 */
export function inlineFigureHmrPlugin(): Plugin {
  return {
    name: "inline-figure-hmr",
    apply: "serve",
    hotUpdate({ file, timestamp }) {
      if (!file.endsWith(".html")) return;
      const { moduleGraph } = this.environment;
      const affected = [...moduleGraph.idToModuleMap.values()].filter(
        (module) =>
          module.file?.endsWith(".md") &&
          file.startsWith(path.dirname(module.file) + path.sep),
      );
      if (affected.length === 0) return;
      const invalidated = new Set<EnvironmentModuleNode>();
      for (const module of affected) {
        moduleGraph.invalidateModule(module, invalidated, timestamp, true);
      }
      if (this.environment.name === "client") {
        this.environment.hot.send({ type: "full-reload" });
      }
      return [];
    },
  };
}
