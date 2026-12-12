<script lang="ts">
  import { PUBLIC_BASE_URL } from "$app/env/public";
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import Clock from "@lucide/svelte/icons/clock";
  import Upload from "@lucide/svelte/icons/upload";
  import { formatDate } from "date-fns";
  import Tag from "../_components/tag.svelte";
  import type { PageProps } from "./$types";
  import LikeButton from "./_components/like-button-3d/index.svelte";
  import NoteNav from "./_components/note-nav.svelte";
  const { data }: PageProps = $props();

  const ogpUrl = $derived(
    new URL(
      `/notes/${encodeURIComponent(data.slug)}/ogp.webp`,
      PUBLIC_BASE_URL,
    ).toString(),
  );

  const jsonLd = $derived(
    JSON.stringify({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: data.metadata.title,
      description: data.description,
      datePublished: data.metadata.published_at.toISOString(),
      inLanguage: "ja",
      author: {
        "@type": "Person",
        name: "9rotama",
        url: PUBLIC_BASE_URL,
      },
      image: ogpUrl,
      mainEntityOfPage: new URL(
        `/notes/${encodeURIComponent(data.slug)}`,
        PUBLIC_BASE_URL,
      ).toString(),
    }).replace(/</g, "\\u003c"),
  );

  const Component = $derived(data.component);
</script>

<svelte:head>
  <title>{data.metadata.title} | 9rtm.dev</title>
  <meta name="description" content={data.description} />
  <meta property="og:title" content={data.metadata.title} />
  <meta property="og:image" content={ogpUrl} />
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  {@html '<script type="application/ld+json">' + jsonLd + "<" + "/script>"}
</svelte:head>

<a
  href="/notes"
  class="group text-muted hover:text-foreground font-display mt-4 flex items-center gap-2 text-sm"
>
  <ArrowLeft
    class="size-5 transition-transform ease-out group-hover:-translate-x-1 group-hover:transform"
  /> <span>back to list</span>
</a>
<main class="mx-auto mt-10">
  <div class="flex flex-col items-center">
    <p class="text-6xl">{data.metadata.emoji}</p>
    <h1
      class=" to-heading-foreground-shade text-heading-foreground font-body mt-4 bg-clip-text text-2xl font-bold tracking-tight"
    >
      {data.metadata.title}
    </h1>

    <div class="text-muted mt-2 flex flex-row items-center gap-4 text-sm">
      <time
        class="flex items-center gap-1"
        datetime={data.metadata.published_at.toISOString()}
      >
        <Upload class="size-4" />{formatDate(
          data.metadata.published_at,
          "MMM dd, yyyy",
        )}
      </time>
      <span class="flex items-center gap-1">
        <Clock class="size-4" />{data.readingMinutes} min read
      </span>
      {#if !data.metadata.published}
        <span class="border-border rounded-full border px-2 text-xs"
          >unpublished</span
        >
      {/if}
    </div>
    {#if data.metadata.tags.length > 0}
      <div class="mt-3 flex flex-wrap justify-center gap-2">
        {#each data.metadata.tags as tag (tag)}
          <a href="/notes?tag={encodeURIComponent(tag)}">
            <Tag {tag} />
          </a>
        {/each}
      </div>
    {/if}
  </div>
  <div
    class="from-border/0 via-border to-border/0 mt-8 h-[1px] w-full bg-gradient-to-r"
  ></div>
  <div class="mt-8">
    <article class="markdown">
      <Component />
    </article>
  </div>
  <div class="mt-20 flex justify-center">
    <LikeButton slug={data.slug} />
  </div>
  <NoteNav prevNote={data.prevNote} nextNote={data.nextNote} />
</main>
