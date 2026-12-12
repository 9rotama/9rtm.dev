<script lang="ts">
  import { PUBLIC_BASE_URL } from "$app/env/public";
  import { isExternalLink } from "#lib/external-link.ts";
  import { ExternalLink as ExternalLinkIcon } from "@lucide/svelte";
  import type { Snippet } from "svelte";
  import type { HTMLAnchorAttributes } from "svelte/elements";

  const {
    children,
    href,
    ...rest
  }: HTMLAnchorAttributes & { children: Snippet } = $props();

  const external = $derived(isExternalLink(href, PUBLIC_BASE_URL));
</script>

<a
  {...rest}
  {href}
  target={external ? "_blank" : rest.target}
  rel={external ? "noopener noreferrer" : rest.rel}
  class="text-link decoration-link/30 hover:text-foreground underline underline-offset-4 transition-colors duration-100 hover:decoration-2"
>
  {@render children()}{#if external}<ExternalLinkIcon
      class="mx-0.5 inline size-[0.8em] align-baseline"
      aria-hidden="true"
    /><span class="sr-only">（新しいタブで開く）</span>{/if}
</a>
