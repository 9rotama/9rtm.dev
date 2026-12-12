<script lang="ts">
  import X from "@lucide/svelte/icons/x";
  import { flushSync } from "svelte";
  import { canAnimate, morph, waitForAnimations } from "./view-transition";

  let {
    source,
    alt,
    caption,
    zoomed = $bindable(false),
  }: {
    /** 拡大元の画像。ここからダイアログ内の画像へ変形させる */
    source: HTMLImageElement | undefined;
    alt: string | null | undefined;
    caption: string | null | undefined;
    /** 表示中は true。拡大元の画像を隠すために使う */
    zoomed?: boolean;
  } = $props();

  const captionId = $props.id();

  let dialog: HTMLDialogElement;
  let image: HTMLImageElement;
  let isClosing = $state(false);
  let aspectRatio = $state(1);
  let maxWidth = $state(0);

  export function open() {
    if (!source || dialog.open) return;
    const from = source;
    aspectRatio =
      from.naturalWidth && from.naturalHeight
        ? from.naturalWidth / from.naturalHeight
        : from.offsetWidth / from.offsetHeight;
    // 原寸より記事内の表示が大きい画像は、原寸を上限にすると開いた瞬間に縮んでしまうため、表示幅も上限の候補に含める
    maxWidth = Math.max(from.naturalWidth, from.offsetWidth);
    const show = () => {
      flushSync(() => (zoomed = true));
      dialog.showModal();
    };
    if (canAnimate()) {
      void morph(from, image, show);
    } else {
      show();
    }
  }

  async function close() {
    if (!source || !dialog.open || isClosing) return;
    const to = source;
    // view transition の update 内で DOM へ即時反映させないと、新しいスナップショットに載らない
    const hide = () =>
      flushSync(() => {
        zoomed = false;
        isClosing = true;
      });
    try {
      if (canAnimate()) {
        await morph(image, to, hide);
      } else {
        hide();
      }
      // close() 前に背景のフェードアウトを待つ。overlay の transition は Safari / Firefox で効かず、即座に消えてしまうため
      await waitForAnimations(dialog);
      dialog.close();
    } finally {
      isClosing = false;
    }
  }

  function onCancel(event: Event) {
    // Esc でも同じ退場アニメーションを通すため、ネイティブの即時 close を止める
    event.preventDefault();
    void close();
  }
</script>

<!-- 余白クリックで閉じたいが、dialog を画面全体に広げているので ::backdrop には当たらず closedby="any" は使えない -->
<dialog
  bind:this={dialog}
  data-closing={isClosing || undefined}
  aria-label={alt ? `${alt}（拡大表示）` : "拡大画像"}
  aria-describedby={caption ? captionId : undefined}
  oncancel={onCancel}
  onclick={close}
  class="image-zoom-dialog m-0 h-dvh max-h-none w-dvw max-w-none cursor-zoom-out bg-transparent p-4 open:flex open:flex-col open:items-center open:justify-center open:gap-3 sm:p-12"
>
  <!-- フェードはラッパー側で行う。ボタン本体に opacity の transition を足すと transition-colors が上書きされ、グラデーションが動かなくなる -->
  <div class="image-zoom-fade fixed top-4 right-4">
    <!-- dialog 内の autofocus は showModal() 時の初期フォーカス指定であり、ページ読み込み時のフォーカス奪取ではない -->
    <!-- svelte-ignore a11y_autofocus -->
    <button
      type="button"
      autofocus
      aria-label="閉じる"
      class="to-card-background-dark from-card-background-vivid-light hover:to-card-background-vivid-light hover:from-card-background-dark border-border focus-visible:outline-accent inline-flex cursor-pointer items-center justify-center rounded-full border bg-gradient-to-b p-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <X class="text-foreground size-5" />
    </button>
  </div>
  <div
    class="image-zoom-stage flex min-h-0 w-full flex-1 items-center justify-center"
  >
    <img
      bind:this={image}
      src={source?.currentSrc || source?.src}
      {alt}
      style:aspect-ratio={aspectRatio}
      style:--image-zoom-ratio={aspectRatio}
      style:--image-zoom-max-width="{maxWidth}px"
      class="image-zoom-image border-border-solid h-auto rounded-lg border"
    />
  </div>
  {#if caption}
    <p
      id={captionId}
      class="image-zoom-fade text-foreground text-center text-sm"
    >
      {caption}
    </p>
  {/if}
</dialog>

<style>
  .image-zoom-dialog[data-closing] .image-zoom-image {
    visibility: hidden;
  }

  .image-zoom-dialog:modal {
    overscroll-behavior: contain;
  }

  .image-zoom-dialog::backdrop {
    overflow: hidden;
    overscroll-behavior: contain;
    background-color: oklch(from var(--color-background) l c h / 0.55);
    backdrop-filter: blur(12px) saturate(1.2);
    opacity: 0;
    transition: opacity 200ms ease-out;
  }

  .image-zoom-dialog[open]:not([data-closing])::backdrop {
    opacity: 1;

    @starting-style {
      opacity: 0;
    }
  }

  .image-zoom-stage {
    container-type: size;
  }

  /* 原寸を超えて引き伸ばすとぼやけるため、原寸と PC での最大幅も上限にする。max-height ではなく幅で絞るのは、縦横比を保ったまま view transition で変形させるため */
  .image-zoom-image {
    width: min(
      100cqw,
      100cqh * var(--image-zoom-ratio),
      var(--image-zoom-max-width),
      64rem
    );
  }

  /* キャプションと閉じるボタンも背景と一緒にフェードさせる */
  .image-zoom-fade {
    transition: opacity 200ms ease-out;
  }

  .image-zoom-dialog[open]:not([data-closing]) .image-zoom-fade {
    @starting-style {
      opacity: 0;
    }
  }

  .image-zoom-dialog[data-closing] .image-zoom-fade {
    opacity: 0;
  }

  @media (prefers-reduced-motion: reduce) {
    .image-zoom-dialog::backdrop,
    .image-zoom-fade {
      transition-duration: 100ms;
    }
  }

  /* ルートを view-transition-name: none でキャプチャ対象から外すと、スクロール位置によってトップレイヤーの dialog が遷移中に描画されなくなる。そのためルートはキャプチャし、新しい状態（生の描画）をそのまま見せて背景のフェードを CSS transition に任せる */
  :global(:root[data-image-zoom-transition]::view-transition-old(root)) {
    display: none;
  }

  :global(:root[data-image-zoom-transition]::view-transition-new(root)) {
    animation: none;
  }

  :global(::view-transition-group(image-zoom)) {
    animation-duration: 300ms;
    animation-timing-function: cubic-bezier(0.2, 0, 0, 1);
  }

  :global(::view-transition-old(image-zoom)),
  :global(::view-transition-new(image-zoom)) {
    height: 100%;
    animation-duration: 300ms;
  }
</style>
