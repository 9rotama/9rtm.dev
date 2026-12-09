<script lang="ts">
  import type { Snippet } from "svelte";

  const { children }: { children: Snippet } = $props();

  // Gradients must live in an SVG document; CSS gradients cannot be used as
  // an SVG fill, so each figure ships its own tiny <defs>.
  const uid = $props.id();
  const nodeFillId = `${uid}-node-fill`;
  const nodeStrokeId = `${uid}-node-stroke`;
</script>

<figure
  class="mermaid-diagram border-border-solid bg-pre-background inset-shadow-shadow mt-8 mb-8 flex justify-center overflow-x-auto rounded-lg border p-4 inset-shadow-sm"
  style:--mermaid-node-fill="url(#{nodeFillId})"
  style:--mermaid-node-stroke="url(#{nodeStrokeId})"
>
  <svg aria-hidden="true" width="0" height="0" class="absolute">
    <defs>
      <linearGradient id={nodeFillId} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" class="stop-fill-top" />
        <stop offset="0.5" class="stop-fill-mid" />
        <stop offset="1" class="stop-fill-bottom" />
      </linearGradient>
      <linearGradient id={nodeStrokeId} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" class="stop-stroke-top" />
        <stop offset="1" class="stop-stroke-bottom" />
      </linearGradient>
    </defs>
  </svg>
  {@render children()}
</figure>

<style>
  /* Wide diagrams ship a second layout for phones (see render-diagram.ts).
     480px matches NARROW_BREAKPOINT there; @container cannot read a var(). */
  .mermaid-diagram {
    container-type: inline-size;
  }
  .mermaid-diagram :global(.mermaid-narrow) {
    display: none;
  }
  @container (width < 480px) {
    .mermaid-diagram :global(.mermaid-wide) {
      display: none;
    }
    .mermaid-diagram :global(.mermaid-narrow) {
      display: block;
    }
  }

  /* The SVG is static markup from pele, so colors follow the site theme
     through inherited custom properties instead of re-rendering. */
  .mermaid-diagram {
    --pele-bg: var(--theme-pre-background);
    --pele-fg: var(--theme-foreground);
    --pele-fg-on-light: oklch(0.22 0.04 291);
    --pele-fg-on-dark: oklch(0.98 0.01 291);
    --pele-muted: var(--theme-muted);
    --pele-line: var(--theme-muted);
    --pele-surface: var(--theme-background);
    --pele-surface-alt: var(--theme-active-lighting);
    --pele-border: var(--theme-border-solid);
    --pele-accent: var(--theme-accent);
    --pele-font: var(--font-body);
    --pele-font-mono: var(--font-code);
    --pele-radius: 6px;

    /* Recessed like code blocks, plus a dot grid so it reads as a canvas
       the glossy nodes sit on. */
    background-image: radial-gradient(
      circle,
      oklch(from var(--theme-border) l c h / 0.4) 1px,
      transparent 1.2px
    );
    background-size: 16px 16px;
    background-position: center;

    /* Categorical series, validated (dataviz validate_palette.js) against
       --theme-pre-background: L band, chroma floor, adjacent CVD ΔE >= 8.
       Dark mode is stepped separately, as shadcn does, so it does not glare. */
    --pele-series-1: oklch(0.56 0.17 290);
    --pele-series-2: oklch(0.66 0.12 200);
    --pele-series-3: oklch(0.76 0.15 75);
    --pele-series-4: oklch(0.62 0.18 0);
    --pele-series-5: oklch(0.54 0.15 255);
    --pele-series-6: oklch(0.7 0.15 145);
    --pele-series-7: oklch(0.58 0.18 330);
    --pele-series-8: oklch(0.66 0.16 45);
  }
  :global(:root.dark) .mermaid-diagram {
    --pele-series-1: oklch(0.63 0.16 290);
    --pele-series-2: oklch(0.68 0.11 200);
    --pele-series-3: oklch(0.7 0.13 75);
    --pele-series-4: oklch(0.62 0.16 0);
    --pele-series-5: oklch(0.58 0.14 255);
    --pele-series-6: oklch(0.69 0.14 145);
    --pele-series-7: oklch(0.6 0.17 330);
    --pele-series-8: oklch(0.66 0.15 45);
  }

  /* In-slice labels (the group pele fills with --pele-bg) sit on a
     translucent white pill added at build time, so one dark ink reads on
     every slot in both modes. Outside labels keep the text color. */
  .mermaid-diagram :global(.pele-slice-labels[fill]) {
    fill: var(--pele-fg-on-light);
    font-weight: 500;
  }
  .mermaid-diagram :global(.mermaid-slice-label-pill) {
    fill: oklch(1 0 0 / 0.6);
  }
  .mermaid-diagram :global(.pele-slices),
  .mermaid-diagram :global(.pele-slice) {
    stroke: var(--theme-pre-background);
    stroke-width: 2px;
  }

  /* Glossy nodes, like the nav bar's round buttons. */
  .stop-fill-top {
    stop-color: var(--theme-card-background-vivid-light);
  }
  .stop-fill-mid {
    stop-color: var(--theme-card-background-vivid);
  }
  .stop-fill-bottom {
    stop-color: var(--theme-card-background-dark);
  }
  .stop-stroke-top {
    stop-color: var(--theme-border);
  }
  .stop-stroke-bottom {
    stop-color: var(--theme-border-solid);
  }
  .mermaid-diagram :global([fill="var(--_s)"]) {
    fill: var(--mermaid-node-fill);
  }
  .mermaid-diagram :global(.pele-node [stroke="var(--_b)"]),
  .mermaid-diagram :global(.pele-node[stroke="var(--_b)"]) {
    stroke: var(--mermaid-node-stroke);
  }
  .mermaid-diagram :global(.pele-node) {
    filter: drop-shadow(
      0 2px 1.5px oklch(from var(--theme-shadow) l c h / 0.6)
    );
  }
  .mermaid-diagram :global(.pele-cluster > rect) {
    fill: oklch(from var(--theme-active-lighting) l c h / 0.5);
    stroke: var(--theme-border);
    stroke-dasharray: 4 3;
  }
</style>
