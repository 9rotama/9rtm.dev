import type { Camera, Mesh, Object3D, Scene, WebGLRenderer } from "three";
import { yieldToMain } from "./yield-to-main";

const READY_POLL_INTERVAL_MS = 10;

type Program = NonNullable<WebGLRenderer["info"]["programs"]>[number] & {
  // @types/threeに定義がない
  isReady(): boolean;
};

function isMesh(object: Object3D): object is Mesh {
  return (object as Partial<Mesh>).isMesh === true;
}

/**
 * シーン内の全シェーダーを、メインスレッドを長くふさがずにコンパイルする。
 * renderer.compileAsync()を使わないのは、待機中にmaterialが破棄されると例外になって中断できず、
 * コンパイル後の初回利用処理(getUniforms)も最初の描画フレームにまとまってしまうため。
 *
 * @returns 最後まで完了したらtrue、中断されたらfalse
 */
export async function precompileShaders(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  signal: AbortSignal,
): Promise<boolean> {
  await yieldToMain();
  if (signal.aborted) return false;

  // three.jsに任せないのは、拡張機能の初回取得がGPUとの同期通信で、
  // 最初の描画フレームまで遅れるとGPU側の処理待ちでメインスレッドが止まるため
  renderer.capabilities.getMaxAnisotropy();

  const meshes: Mesh[] = [];
  scene.traverse((object) => {
    if (isMesh(object)) meshes.push(object);
  });

  for (const mesh of meshes) {
    renderer.compile(mesh, camera, scene);
    await yieldToMain();
    if (signal.aborted) return false;
  }

  for (const program of [...(renderer.info.programs ?? [])] as Program[]) {
    while (!program.isReady()) {
      await new Promise((resolve) =>
        setTimeout(resolve, READY_POLL_INTERVAL_MS),
      );
      if (signal.aborted) return false;
    }
    program.getUniforms();
    await yieldToMain();
    if (signal.aborted) return false;
  }

  return true;
}
