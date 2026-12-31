<script lang="ts">
  import type { Snippet } from "svelte";

  const { children }: { children: Snippet } = $props();
</script>

<!--
  leading を親から継承させない: Safari は代替フォントの高さを上書きできず、
  code のベースラインがずれて行が伸びる。Web フォントが届くと縮み、以降の本文が動く。
-->
<code
  class="bg-pre-background font-code border-border text-code-foreground mx-0.75 inline rounded-md border px-1 py-0.25 text-[0.9em] leading-none"
>
  {@render children()}
</code>
