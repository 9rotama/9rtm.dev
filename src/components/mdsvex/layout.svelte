<script module lang="ts">
  export { default as a } from "./a.svelte";
  export { default as CodeBlock } from "./code-block.svelte";
  export { default as code } from "./code.svelte";
  export { default as h1 } from "./h1.svelte";
  export { default as h2 } from "./h2.svelte";
  export { default as h3 } from "./h3.svelte";
  export { default as h4 } from "./h4.svelte";
  export { default as h5 } from "./h5.svelte";
  export { default as h6 } from "./h6.svelte";
  export { default as img } from "./img.svelte";
  export { default as input } from "./input.svelte";
  export { default as LinkPreview } from "./link-preview.svelte";
  export { default as MermaidDiagram } from "./mermaid-diagram.svelte";
  export { default as p } from "./p.svelte";
  export { default as table } from "./table.svelte";
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import { defineNoteFigure } from "#lib/figure/note-figure.ts";

  onMount(defineNoteFigure);
</script>

<slot />
