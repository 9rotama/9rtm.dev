<script lang="ts">
  import { T, useTask, useThrelte } from "@threlte/core";
  import { useGltf, useGltfAnimations } from "@threlte/extras";
  import { animate, eases } from "animejs";
  import { onDestroy } from "svelte";
  import { precompileShaders } from "./precompile-shaders";

  interface Props {
    hovered?: boolean;
    /** モデルの読み込みとシェーダーの準備が完了し、登場アニメーションを開始したときに呼ばれる */
    onappear?: () => void;
  }

  const { hovered = false, onappear }: Props = $props();

  const { renderer, scene, camera } = useThrelte();

  const basePos = { x: 0, y: -0.5, z: 0 };
  const floatAmplitude = 0.15;
  const floatSpeed = 1.5;

  let time = $state(0);

  const earAnim = { r: 0, l: 0 };

  const gltf = useGltf("/models/mascot.glb");
  const { actions } = useGltfAnimations(gltf);

  // 登場アニメーション: 画面上部の外から落ちてきて、少し下に沈んでから定常位置に戻る
  const ENTER_OFFSET_Y = 8;
  const enterAnim = { y: ENTER_OFFSET_Y };
  let enterOffsetY = $state(ENTER_OFFSET_Y);
  let preparing = false;
  let entered = $state(false);

  const abortController = new AbortController();
  onDestroy(() => abortController.abort());

  $effect(() => {
    if (!$gltf || preparing) return;
    preparing = true;
    void precompileShaders(
      renderer,
      scene,
      camera.current,
      abortController.signal,
    ).then((completed) => {
      if (completed) enter();
    });
  });

  function enter() {
    entered = true;
    onappear?.();

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      enterAnim.y = 0;
      return;
    }
    animate(enterAnim, {
      y: 0,
      duration: 850,
      ease: eases.outBack(1.4),
    });
  }

  $effect(() => {
    if ($actions) {
      for (const action of Object.values($actions)) {
        action?.play();
      }
    }
  });

  $effect(() => {
    if (hovered) {
      animate(earAnim, {
        r: [0, 0.15, 0, 0.15, 0],
        l: [0, -0.15, 0, -0.15, 0],
        duration: 600,
        ease: eases.inOutSine,
      });
    }
  });

  const TIME_CYCLE = Math.PI * 200;

  useTask((delta) => {
    time = (time + delta) % TIME_CYCLE;
    enterOffsetY = enterAnim.y;

    if ($gltf) {
      const tailRoot = $gltf.nodes["tail_root"];
      if (tailRoot) {
        tailRoot.rotation.z = Math.sin(time * 1.2) * 0.15;
        tailRoot.rotation.x = Math.sin(time * 0.9) * 0.1;
      }

      const tailTip = $gltf.nodes["tail_tip"];
      if (tailTip) {
        tailTip.rotation.y += delta * 3;
      }

      const earR = $gltf.nodes["ear_R"];
      const earL = $gltf.nodes["ear_L"];
      if (earR && earL) {
        earR.rotation.z = earAnim.r;
        earL.rotation.z = earAnim.l;
      }
    }
  });

  const floatY = $derived(
    basePos.y + enterOffsetY + Math.sin(time * floatSpeed) * floatAmplitude,
  );
  const rotX = $derived(Math.sin(time * 0.4) * 0.08);
  const rotY = $derived(Math.sin(time * 0.3) * 0.35);
  const rotZ = $derived(Math.sin(time * 0.5) * 0.06);
</script>

{#if $gltf}
  <T.Group
    visible={entered}
    position={[basePos.x, floatY, basePos.z]}
    rotation={[rotX, rotY, rotZ]}
  >
    <T is={$gltf.scene} scale={1.3} />
  </T.Group>
{/if}
