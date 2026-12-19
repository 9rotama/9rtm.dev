<script lang="ts">
  import type { HTMLImgAttributes } from "svelte/elements";
  import ImageZoomDialog from "./image-zoom/image-zoom-dialog.svelte";

  // Markdown images only carry src, alt and title. Not spread onto <img>:
  // Svelte then renders inline onload/onerror attributes (to replay events
  // from before hydration), which the CSP blocks.
  const { src, title, alt }: HTMLImgAttributes = $props();

  let thumbnail = $state<HTMLImageElement>();
  let dialog: ImageZoomDialog;
  let zoomed = $state(false);
</script>

<figure class="mt-8 mb-8">
  <button
    type="button"
    data-zoomed={zoomed || undefined}
    aria-haspopup="dialog"
    onclick={() => dialog.open()}
    class="image-zoom-trigger group focus-visible:outline-accent block w-full cursor-zoom-in rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4"
  >
    <img
      bind:this={thumbnail}
      {src}
      {alt}
      class="border-border-solid w-full rounded-lg border"
    />
    <span class="sr-only">（拡大表示）</span>
  </button>
  {#if title}
    <figcaption class="text-muted mt-2 text-center text-sm">
      {title}
    </figcaption>
  {/if}
</figure>

<ImageZoomDialog
  bind:this={dialog}
  bind:zoomed
  source={thumbnail}
  {alt}
  caption={title}
/>

<style>
  .image-zoom-trigger[data-zoomed] img {
    visibility: hidden;
  }
</style>
