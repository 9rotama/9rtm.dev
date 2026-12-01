const TRANSITION_NAME = "image-zoom";

export function canAnimate() {
  return (
    typeof document.startViewTransition === "function" &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

// 画像だけをモーフさせるため、遷移中はルートのクロスフェードを止めて背景を生のまま描画する
export async function morph(
  from: HTMLElement,
  to: HTMLElement,
  update: () => void,
) {
  from.style.viewTransitionName = TRANSITION_NAME;
  document.documentElement.dataset.imageZoomTransition = "";
  const transition = document.startViewTransition(() => {
    from.style.viewTransitionName = "";
    to.style.viewTransitionName = TRANSITION_NAME;
    update();
  });
  try {
    await transition.finished;
  } finally {
    to.style.viewTransitionName = "";
    delete document.documentElement.dataset.imageZoomTransition;
  }
}

export async function waitForAnimations(element: Element) {
  const animations = element.getAnimations({ subtree: true });
  if (animations.length === 0) return;
  await Promise.race([
    Promise.allSettled(animations.map((a) => a.finished)),
    new Promise((resolve) => setTimeout(resolve, 1000)),
  ]);
}
