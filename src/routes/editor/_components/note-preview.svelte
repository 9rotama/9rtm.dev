<script lang="ts">
  import { untrack } from "svelte";

  type Props = { src: string };

  const { src }: Props = $props();

  // 表示中の iframe をその場で再読み込みすると、白い画面と先頭位置が一瞬見える。
  // 裏の iframe で読み込んでスクロール位置を合わせてから表と入れ替える
  const frames: HTMLIFrameElement[] = $state([]);
  let front = $state(0);
  let generation = 0;

  const nextFrame = () =>
    new Promise((resolve) => requestAnimationFrame(resolve));

  // プレビュー内の外部リンクをたどると iframe が別オリジンになり、location や scrollY を読むと例外になる。
  // そのときは記事の URL と先頭位置で読み込み直す
  function currentLocation(frame: HTMLIFrameElement): string {
    try {
      const href = frame.contentWindow?.location.href;
      return href && href !== "about:blank" ? href : src;
    } catch {
      return src;
    }
  }

  function currentScroll(frame: HTMLIFrameElement): number {
    try {
      return frame.contentWindow?.scrollY ?? 0;
    } catch {
      return 0;
    }
  }

  /** Navigates the hidden frame to `url` as a fresh load, with no history state to restore. */
  function loadFresh(frame: HTMLIFrameElement, url: string) {
    const win = frame.contentWindow as (Window & typeof globalThis) | null;
    try {
      // 同じ URL を読み直すと history.state が引き継がれ、SvelteKit はそれを再読み込みとみなして、
      // この iframe で前に保存したスクロール位置へ起動後に戻してしまう。先に state を消しておく。
      // history.replaceState は SvelteKit が警告付きの関数に差し替えているので、元の実装を呼ぶ
      win!.History.prototype.replaceState.call(win!.history, null, "");
      win!.location.replace(url);
    } catch {
      // 別オリジンのページからは URL が変わるので、引き継がれる state も無い
      frame.src = url;
    }
  }

  /** Reloads the preview behind the scenes and swaps it in at the same scroll position. */
  export function refresh() {
    const shown = frames[front];
    const hidden = frames[1 - front];
    if (!shown || !hidden) return;
    // iframe の contentWindow は WindowProxy なので、読み込み直した後も同じ参照で新しいページを指す
    const win = hidden.contentWindow;
    if (!win) return;
    const url = currentLocation(shown);
    const scrollY = currentScroll(shown);
    const current = ++generation;
    hidden.addEventListener(
      "load",
      async () => {
        if (current !== generation) return;
        // SvelteKit の起動処理が load の後に走ることがあるので、2 フレーム待ってから合わせ直す
        win.scrollTo({ top: scrollY, behavior: "instant" });
        await nextFrame();
        await nextFrame();
        if (current !== generation) return;
        win.scrollTo({ top: scrollY, behavior: "instant" });
        front = 1 - front;
      },
      { once: true },
    );
    loadFresh(hidden, url);
  }

  $effect(() => {
    const url = src;
    untrack(() => {
      generation += 1;
      const shown = frames[front];
      if (shown) shown.src = url;
    });
  });
</script>

<div class="relative size-full">
  {#each [0, 1] as index (index)}
    <iframe
      bind:this={frames[index]}
      title={index === front
        ? "記事のプレビュー"
        : "記事のプレビュー（更新用）"}
      class={[
        "absolute inset-0 block size-full",
        index !== front && "invisible",
      ]}
      inert={index !== front}
      aria-hidden={index !== front ? "true" : undefined}
    ></iframe>
  {/each}
</div>
