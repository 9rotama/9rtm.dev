import {
  Group,
  Mesh,
  PerspectiveCamera,
  Scene,
  type WebGLRenderer,
} from "three";
import { describe, expect, it, vi } from "vitest";
import { precompileShaders } from "../src/routes/_components/emoti-kun/precompile-shaders";

function setup({ pollsUntilReady = 0 } = {}) {
  const programs = [0, 1].map(() => {
    let polls = 0;
    return {
      isReady: vi.fn(() => polls++ >= pollsUntilReady),
      getUniforms: vi.fn(),
    };
  });
  const compile = vi.fn();
  const renderer = {
    compile,
    capabilities: { getMaxAnisotropy: () => 1 },
    info: { programs },
  } as unknown as WebGLRenderer;

  const scene = new Scene();
  const hidden = new Group();
  hidden.visible = false;
  hidden.add(new Mesh());
  scene.add(new Mesh(), hidden);

  return {
    renderer,
    compile,
    programs,
    scene,
    camera: new PerspectiveCamera(),
  };
}

describe("precompileShaders", () => {
  it("非表示のものも含めた全meshをコンパイルする", async () => {
    const { renderer, compile, scene, camera } = setup();
    const completed = await precompileShaders(
      renderer,
      scene,
      camera,
      new AbortController().signal,
    );
    expect(completed).toBe(true);
    expect(compile).toHaveBeenCalledTimes(2);
  });

  it("コンパイルが終わるまでprogramに触れない", async () => {
    const { renderer, programs, scene, camera } = setup({ pollsUntilReady: 2 });
    await precompileShaders(
      renderer,
      scene,
      camera,
      new AbortController().signal,
    );
    for (const { isReady, getUniforms } of programs) {
      expect(isReady).toHaveBeenCalledTimes(3);
      expect(getUniforms).toHaveBeenCalledOnce();
    }
  });

  it("待機中に中断されたら、以降はprogramに触れず未完了を返す", async () => {
    const { renderer, programs, scene, camera } = setup({
      pollsUntilReady: Infinity,
    });
    const controller = new AbortController();
    const result = precompileShaders(
      renderer,
      scene,
      camera,
      controller.signal,
    );
    await vi.waitFor(() => expect(programs[0].isReady).toHaveBeenCalled());
    controller.abort();
    expect(await result).toBe(false);
    expect(programs[0].getUniforms).not.toHaveBeenCalled();
  });
});
