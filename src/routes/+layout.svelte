<script lang="ts">
  import { PUBLIC_BASE_URL } from "$app/env/public";

  import { page } from "$app/state";
  import { ModeWatcher } from "mode-watcher";
  import "../app.css";
  import Footer from "./_components/footer.svelte";
  import NavBar from "./_components/nav-bar.svelte";
  let { children, data } = $props();

  // ノート記事ページはスマホの横マージンを半分にし、PCでは記事幅を5/4に広げる
  const isNoteArticle = $derived(
    page.route.id?.startsWith("/notes/[slug]") ?? false,
  );

  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "9rtm.dev",
    url: PUBLIC_BASE_URL,
    author: {
      "@type": "Person",
      name: "9rotama",
      url: "https://github.com/9rotama",
      jobTitle: "web developer",
      description: "front-end developer in 千葉",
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
</svelte:head>

<ModeWatcher />
<div
  class={[
    "mx-auto flex min-h-screen flex-col pb-28",
    isNoteArticle ? "max-w-[52.5rem] px-2 sm:px-4" : "max-w-2xl px-4",
  ]}
>
  <div class={["flex-1", isNoteArticle ? "mx-1 sm:mx-2" : "mx-2"]}>
    {@render children()}
  </div>
  <div class="mt-30">
    <Footer />
  </div>
</div>
<NavBar />
