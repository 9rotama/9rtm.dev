<script lang="ts">
  import type { Snippet } from "svelte";

  const { children }: { children: Snippet } = $props();
</script>

<!-- tabindex を省かない: Safari はスクロール領域に自動でフォーカスを当てず、キーボードで横スクロールできない -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
  role="region"
  aria-label="表"
  tabindex="0"
  class="border-border-solid focus-visible:outline-accent bg-pre-background inset-shadow-shadow my-8 overflow-x-auto rounded-lg border inset-shadow-sm focus-visible:outline-2 focus-visible:outline-offset-4"
>
  <table class="w-full text-sm/6">
    {@render children()}
  </table>
</div>
