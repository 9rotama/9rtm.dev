<script lang="ts">
  import { PUBLIC_BASE_URL } from "$app/env/public";
  import { browser } from "$app/env";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import type { PageProps } from "./$types";
  import GradientBorder from "../_components/gradient-border.svelte";
  import Note from "./_components/note.svelte";
  import Tag from "./_components/tag.svelte";
  import Mascot from "./_components/mascot.svelte";
  import { onMount, tick } from "svelte";
  import {
    setUnpublishedVisible,
    unpublishedPreview,
  } from "./_lib/unpublished-preview.svelte";

  let { data }: PageProps = $props();

  // prerender のため、サーバーは ?tag= を読めず全件を描画する。
  // hydration 後に絞り込むと一覧が縮んでレイアウトがずれるので、
  // 最初の描画の前に同じ絞り込みを CSS で当てておく。
  // /notes を prerender から外せばサーバーで絞り込めるが、全リクエストが Worker の SSR になるため選ばない。
  // タグを空白区切りにして ~= で照合しない: 空白を含むタグで Svelte 側の絞り込みと結果が食い違う。
  const tagPrefilterStyleId = "notes-tag-prefilter";
  const tagPrefilterScript = `(()=>{const t=new URLSearchParams(location.search).get("tag");if(!t)return;const s=document.createElement("style");s.id=${JSON.stringify(tagPrefilterStyleId)};s.textContent='[data-note-tags]:not([data-note-tags*="'+CSS.escape(JSON.stringify(t))+'"]){display:none}';document.head.append(s)})()`;

  // CSS の絞り込みが効いた HTML を hydration する間は、サーバーの HTML と同じ全件を描画する。
  // hydration 中に絞り込むと DOM が作り直され、表示中の行もずれとして数えられるため。
  // クライアント側の遷移では CSS が無いので、最初から絞り込む。
  let filterReady = $state(
    browser && !document.getElementById(tagPrefilterStyleId),
  );
  const selectedTag = $derived(
    filterReady ? page.url.searchParams.get("tag") : null,
  );

  // Dev only: /notes?unpublished=1 shows unpublished notes, =0 hides them.
  // The choice is remembered so links back to /notes keep it.
  $effect(() => {
    if (!import.meta.env.DEV) return;
    const param = page.url.searchParams.get("unpublished");
    if (param === "1" || param === "0") setUnpublishedVisible(param === "1");
  });

  const visibleNotes = $derived(
    data.notes.filter(
      (note) => !note.unpublished || unpublishedPreview.visible,
    ),
  );

  const allTags = $derived.by(() => {
    const tagSet = new Set<string>();
    for (const note of visibleNotes) {
      for (const tag of note.tags) {
        tagSet.add(tag);
      }
    }
    return [...tagSet].sort();
  });

  const filteredNotes = $derived.by(() => {
    if (!selectedTag) return visibleNotes;
    return visibleNotes.filter((note) => note.tags.includes(selectedTag));
  });

  onMount(async () => {
    filterReady = true;
    await tick();
    // Svelte 側の絞り込みが反映されたので外す。残すと「all」に戻しても一覧が隠れたままになる
    document.getElementById(tagPrefilterStyleId)?.remove();
  });

  function selectTag(tag: string | null) {
    const url = new URL(page.url.href);
    if (tag) {
      url.searchParams.set("tag", tag);
    } else {
      url.searchParams.delete("tag");
    }
    goto(url, { replace: true, reset: false });
  }
</script>

<main class="relative mx-auto mt-16 max-w-lg">
  <div class="flex flex-row items-center justify-center gap-2">
    <img
      alt="title frame"
      src="/title-frame.svg"
      class="size-5 -scale-x-100 animate-pulse"
    />
    <h1
      class="font-display from-heading-foreground via-heading-foreground to-heading-foreground-shade bg-gradient-to-b bg-clip-text text-xl text-transparent"
    >
      notes
    </h1>
    <img
      alt="title frame"
      src="/title-frame.svg"
      class="size-5 animate-pulse"
    />
  </div>
  <p class="text-muted mt-4 text-center text-sm tracking-widest">
    雑記・備忘録
  </p>
  <div class="mt-10 flex flex-col items-center">
    <div class="flex flex-wrap justify-center gap-2">
      <button onclick={() => selectTag(null)}>
        <Tag active={selectedTag === null} />
      </button>
      {#each allTags as tag (tag)}
        <button onclick={() => selectTag(tag)}>
          <Tag {tag} active={selectedTag === tag} />
        </button>
      {/each}
    </div>

    <div class="mt-16 flex w-full flex-col">
      {#each filteredNotes as note (note.slug)}
        <div data-note-tags={JSON.stringify(note.tags)}>
          <Note data={note} />
          <GradientBorder />
          <!--↓svelteが動的ルート用のOGPをクロールさせるための空リンク-->
          <a
            class="hidden"
            href={`/notes/${encodeURIComponent(note.slug)}/ogp.webp`}
            aria-label="ogp"
          ></a>
        </div>
      {/each}
    </div>
  </div>
  <div class="mx-auto mt-16 size-[230px] opacity-50">
    <Mascot />
  </div>
</main>

<svelte:head>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  {@html "<script>" + tagPrefilterScript + "<" + "/script>"}
  <title>notes | 9rtm.dev</title>
  <meta
    name="description"
    content="9rotama / くろたまのプロフィール・技術ブログ。フロントエンド開発やThree.jsについて書いています。"
  />
  <meta property="og:title" content="notes | 9rtm.dev" />
  <meta
    property="og:image"
    content={new URL(`/ogp.webp`, PUBLIC_BASE_URL).toString()}
  />
</svelte:head>
