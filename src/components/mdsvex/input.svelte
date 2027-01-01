<script lang="ts">
  import Check from "@lucide/svelte/icons/check";
  import type { HTMLInputAttributes } from "svelte/elements";

  // Markdown から出る input はタスクリストのチェックボックスだけ
  const { type, checked, disabled }: HTMLInputAttributes = $props();
</script>

<!-- 文中に置いたままにしない: 折り返した行や、同じリストの普通の項目と文字の左端がずれる -->
<span class="absolute top-1 -left-6.5 grid size-4.5 place-items-center">
  <input
    {type}
    {checked}
    {disabled}
    class="border-border-solid bg-pre-background inset-shadow-shadow col-start-1 row-start-1 size-full appearance-none rounded-sm border inset-shadow-sm"
  />
  {#if checked}
    <Check
      class="text-background pointer-events-none relative col-start-1 row-start-1 size-3.5"
      strokeWidth={3.5}
      aria-hidden="true"
    />
  {/if}
</span>

<style>
  input:checked {
    border-color: color-mix(in oklab, var(--color-link), black 15%);
    background: linear-gradient(
      to bottom,
      color-mix(in oklab, var(--color-link), white 25%),
      color-mix(in oklab, var(--color-link), black 10%)
    );
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.3),
      inset 0 -1px 2px rgb(0 0 0 / 0.15),
      0 1px 3px var(--color-shadow);
  }

  /* グラデーションを残さない: 強制カラーモードで上書きされず、OS の配色になったチェックが見えにくくなる */
  @media (forced-colors: active) {
    input:checked {
      background: none;
    }
  }
</style>
