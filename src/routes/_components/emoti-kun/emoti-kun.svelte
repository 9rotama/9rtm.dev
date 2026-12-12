<script lang="ts">
  import { Canvas } from "@threlte/core";
  import { onMount } from "svelte";
  import EmotiKunScene from "./emoti-kun-scene.svelte";
  import { yieldToMain } from "./yield-to-main";

  let hovered = $state(false);
  let rendererCreated = $state(false);

  onMount(async () => {
    await yieldToMain();
    rendererCreated = true;
  });
</script>

<div
  onpointerenter={() => (hovered = true)}
  onpointerleave={() => (hovered = false)}
  role="img"
  class="size-full"
>
  <Canvas>
    {#if rendererCreated}
      <EmotiKunScene {hovered} />
    {/if}
  </Canvas>
</div>
