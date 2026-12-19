<script lang="ts">
  import { PUBLIC_BASE_URL } from "$app/env/public";
  import { browser } from "$app/env";

  import { page } from "$app/state";
  import {
    isEditorPreview,
    isNoteChange,
    skipReload,
  } from "#lib/note-editor/hmr.ts";
  import { ModeWatcher } from "mode-watcher";
  import { THEME_INIT_SCRIPT } from "#lib/inline-scripts.ts";
  import "../app.css";
  import Footer from "./_components/footer.svelte";
  import NavBar from "./_components/nav-bar.svelte";
  let { children, data } = $props();

  // ノート記事ページはスマホの横マージンを少し狭くする（24px → 20px）
  const isNoteArticle = $derived(
    page.route.id?.startsWith("/notes/[slug]") ?? false,
  );

  // エディタは画面全体を使うので、ナビゲーションやフッターを出さない
  const isEditor = $derived(page.route.id?.startsWith("/editor") ?? false);

  // SSR のモジュールランナーにも import.meta.hot があり、そこで window を読むと dev サーバーが落ちる
  if (browser && import.meta.hot) {
    // エディタのプレビューとして開かれているときは、記事の保存で再読み込みしない。
    // エディタが裏で読み込んだ新しいプレビューと差し替える
    import.meta.hot.on("vite:beforeFullReload", (payload) => {
      if (isNoteChange(payload) && isEditorPreview()) skipReload(payload);
    });
  }

  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "9rtm.dev",
    url: PUBLIC_BASE_URL,
    author: {
      "@type": "Person",
      name: "9rotama",
      url: "https://github.com/9rotama",
      jobTitle: "front-end developer",
      description: "front-end developer",
      sameAs: ["https://github.com/9rotama", "https://zenn.dev/9rotama"],
    },
  });
</script>

<svelte:head>
  <link rel="canonical" href={data.canonicalUrl} />
  <link
    rel="alternate"
    type="application/rss+xml"
    title="9rtm.dev"
    href="/rss.xml"
  />
  <title>9rtm.dev</title>
  <meta name="twitter:card" content={data.twitterCard} />
  <meta property="og:type" content={data.ogType} />
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  {@html '<script type="application/ld+json">' + jsonLd + "<" + "/script>"}
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  {@html "<script>" + THEME_INIT_SCRIPT + "<" + "/script>"}
</svelte:head>

<!-- The head script comes from THEME_INIT_SCRIPT, whose hash is in the CSP. -->
<ModeWatcher disableHeadScriptInjection />
{#if isEditor}
  {@render children()}
{:else}
  <div class="mx-auto flex min-h-screen max-w-2xl flex-col px-4 pb-28">
    <div class={["flex-1", isNoteArticle ? "mx-1 sm:mx-2" : "mx-2"]}>
      {@render children()}
    </div>
    <div class="mt-30">
      <Footer />
    </div>
  </div>
  <NavBar />
{/if}
