<script lang="ts">
  import { T, useTask } from "@threlte/core";
  import { animate, eases } from "animejs";
  import { mode } from "mode-watcher";
  import { Color } from "three";
  import { getEmotiKunColors } from "./colors";
  import EmotiKunFloorFrag from "./emoti-kun-floor.frag?raw";
  import EmotiKunFloorVert from "./emoti-kun-floor.vert?raw";

  interface Props {
    /** trueになるとグリッドを中心から広げて表示する */
    visible?: boolean;
  }

  const { visible = false }: Props = $props();

  const colors = $derived(
    getEmotiKunColors(mode.current === "dark" ? "dark" : "light"),
  );

  const gridColor = $derived(new Color(colors.floorGrid).convertLinearToSRGB());
  const bgColor = $derived(new Color(colors.floorBg).convertLinearToSRGB());

  const TIME_CYCLE = Math.PI * 200;

  let time = $state(0);

  // 可視範囲の半径（0で非表示、1で全体を表示）
  const revealAnim = { radius: 0 };
  let revealRadius = $state(0);
  let revealed = false;

  $effect(() => {
    if (!visible || revealed) return;
    revealed = true;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      revealAnim.radius = 1;
      return;
    }
    animate(revealAnim, {
      radius: 1,
      duration: 700,
      ease: eases.outCubic,
    });
  });

  useTask(
    (delta) => {
      time = (time + delta) % TIME_CYCLE;
      revealRadius = revealAnim.radius;
    },
    { autoStart: true },
  );
</script>

<T.Mesh {visible} rotation={[Math.PI * -0.5, 0, 0]} position={[0, -1.5, 0]}>
  <T.PlaneGeometry args={[10, 10]} />
  <T.ShaderMaterial
    fragmentShader={EmotiKunFloorFrag}
    vertexShader={EmotiKunFloorVert}
    uniforms={{
      u_time: { value: 0 },
      u_reveal: { value: 0 },
      u_grid_r: { value: 0 },
      u_grid_g: { value: 0 },
      u_grid_b: { value: 0 },
      u_bg_r: { value: 0 },
      u_bg_g: { value: 0 },
      u_bg_b: { value: 0 },
    }}
    uniforms.u_time.value={time}
    uniforms.u_reveal.value={revealRadius}
    uniforms.u_grid_r.value={gridColor.r}
    uniforms.u_grid_g.value={gridColor.g}
    uniforms.u_grid_b.value={gridColor.b}
    uniforms.u_bg_r.value={bgColor.r}
    uniforms.u_bg_g.value={bgColor.g}
    uniforms.u_bg_b.value={bgColor.b}
    alphaTest={0.5}
  />
</T.Mesh>
