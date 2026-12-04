<script lang="ts">
  import { T, useThrelte } from "@threlte/core";
  import { OrbitControls } from "@threlte/extras";

  import { mode } from "mode-watcher";
  import { Color } from "three";
  import { getEmotiKunColors } from "./colors";
  import EmotiKunFloor from "./emoti-kun-floor.svelte";
  import EmotiKunText from "./emoti-kun-text.svelte";

  interface Props {
    hovered?: boolean;
  }

  const { hovered = false }: Props = $props();

  const { scene, size } = useThrelte();

  // スマホなど狭い画面（キャンバス幅500px未満）ではキャラクターが小さく見えるため、カメラを近づける
  const isNarrow = $derived($size.width < 500);
  // 寄った分キャラクターが上に寄るので、カメラと注視点を上げて中央に収める
  const camera = $derived<{
    position: [number, number, number];
    target: [number, number, number];
  }>(
    isNarrow
      ? { position: [0, 3.8, 6], target: [0, 2.3, 0] }
      : { position: [0, 3, 8], target: [0, 1.5, 0] },
  );

  const colors = $derived(
    getEmotiKunColors(mode.current === "dark" ? "dark" : "light"),
  );

  $effect(() => {
    scene.background = new Color(colors.background);
  });
</script>

<EmotiKunText {hovered} />
<EmotiKunFloor />
<T.PerspectiveCamera makeDefault fov={50} position={camera.position}>
  <OrbitControls
    target={camera.target}
    enableZoom={false}
    enableDamping
    enablePan={false}
  />
</T.PerspectiveCamera>
<T.AmbientLight intensity={3} color={colors.pointLight} />
<T.RectAreaLight
  position={[0, -1.5, 0]}
  rotation={[Math.PI / 2, 0, 0]}
  intensity={5}
  width={5}
  height={5}
  visible
  color={colors.rectAreaLight}
/>
