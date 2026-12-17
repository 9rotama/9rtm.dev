<script lang="ts">
  import { beforeNavigate, goto } from "$app/navigation";
  import { isNoteChange, skipReload } from "#lib/note-editor/hmr.ts";
  import type { NoteFile, NoteSummary } from "#lib/note-editor/shared.ts";
  import ExternalLink from "@lucide/svelte/icons/external-link";
  import FilePlus from "@lucide/svelte/icons/file-plus";
  import RotateCw from "@lucide/svelte/icons/rotate-cw";
  import Save from "@lucide/svelte/icons/save";
  import { Toolbar } from "bits-ui";
  import { onMount } from "svelte";
  import MarkdownEditor from "../_components/markdown-editor.svelte";
  import NewNoteDialog from "../_components/new-note-dialog.svelte";
  import NotePreview from "../_components/note-preview.svelte";
  import NoteSelect from "../_components/note-select.svelte";
  import {
    createNote,
    getNote,
    listNotes,
    saveNote,
    SaveConflictError,
    uploadMedia,
  } from "../_lib/api.ts";
  import { buttonClass } from "../_lib/button.ts";
  import type { PageProps } from "./$types";

  const AUTOSAVE_DELAY_MS = 700;

  const { data }: PageProps = $props();

  type SaveState = "saved" | "dirty" | "saving" | "conflict" | "error";

  let notes = $state<NoteSummary[]>([]);
  let note = $state<NoteFile | null>(null);
  let loadError = $state("");
  let source = "";
  let savedSource = "";
  let saveState = $state<SaveState>("saved");
  let conflictSource = $state<string | null>(null);
  let announcement = $state("");
  let pendingUploads = $state(0);

  let editor = $state<MarkdownEditor>();
  let dialog = $state<NewNoteDialog>();
  let preview = $state<NotePreview>();
  let autosaveTimer: ReturnType<typeof setTimeout> | undefined;
  let inFlight: Promise<void> | undefined;

  const previewPath = $derived(
    note ? `/notes/${encodeURIComponent(note.slug)}` : null,
  );

  const saveLabel: Record<SaveState, string> = {
    saved: "saved",
    dirty: "unsaved",
    saving: "saving…",
    conflict: "conflict",
    error: "save failed",
  };

  function announce(message: string) {
    announcement = message;
  }

  async function refreshNotes() {
    notes = await listNotes();
  }

  let loadGeneration = 0;

  async function open(slug: string | null) {
    // 続けて記事を選ぶと読み込みが重なる。先に頼んだ方が遅れて届くと、後の記事を上書きしてしまう
    const generation = ++loadGeneration;
    note = null;
    loadError = "";
    conflictSource = null;
    if (!slug) return;
    try {
      const loaded = await getNote(slug);
      if (generation !== loadGeneration) return;
      source = savedSource = loaded.source;
      saveState = "saved";
      note = loaded;
    } catch (cause) {
      if (generation !== loadGeneration) return;
      loadError = cause instanceof Error ? cause.message : String(cause);
    }
  }

  async function runSave() {
    if (!note || saveState === "conflict") return;
    const slug = note.slug;
    const sending = source;
    saveState = "saving";
    try {
      const saved = await saveNote(slug, sending, note.version);
      if (note?.slug !== slug) return;
      note.version = saved.version;
      savedSource = sending;
      saveState = source === savedSource ? "saved" : "dirty";
    } catch (cause) {
      if (note?.slug !== slug) return;
      if (cause instanceof SaveConflictError) {
        saveState = "conflict";
        conflictSource = cause.conflict.source;
        note.version = cause.conflict.version;
        announce("ファイルが別の場所で変更されたため、自動保存を止めました");
        return;
      }
      saveState = "error";
      announce(
        `保存できませんでした: ${cause instanceof Error ? cause.message : cause}`,
      );
    }
  }

  /** Saves now, waiting for any save already running so writes stay ordered. */
  async function flush() {
    clearTimeout(autosaveTimer);
    while (inFlight) await inFlight;
    if (!note || source === savedSource || saveState === "conflict") return;
    inFlight = runSave().finally(() => (inFlight = undefined));
    await inFlight;
    if (saveState === "dirty") await flush();
  }

  function handleChange(next: string) {
    source = next;
    if (saveState === "conflict") return;
    // 保存中に元の内容へ戻しても「保存済み」にしない。送信中の内容がこの後ディスクに書かれるので、
    // ここで離れると戻した内容が書き出されない。保存が終われば runSave が改めて判定する
    saveState = inFlight
      ? "saving"
      : source === savedSource
        ? "saved"
        : "dirty";
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(flush, AUTOSAVE_DELAY_MS);
  }

  function resolveWithDisk() {
    if (conflictSource === null) return;
    // savedSource を先に合わせ、setSource による変更通知を保存対象にしない
    source = savedSource = conflictSource;
    editor?.setSource(conflictSource);
    conflictSource = null;
    saveState = "saved";
    announce("ディスクの内容を読み込みました");
  }

  async function resolveWithEditor() {
    if (conflictSource === null) return;
    // runSave の 409 で note.version はディスク側の版になっている。比べる相手もディスクの内容にそろえる。
    // 空文字などを「未保存」の目印に使うと、本文がその値のときに保存が送られない
    savedSource = conflictSource;
    conflictSource = null;
    saveState = source === savedSource ? "saved" : "dirty";
    await flush();
    if (saveState === "saved") announce("エディタの内容で上書きしました");
  }

  async function handleFiles(files: File[], at: number) {
    if (!note) return;
    const slug = note.slug;
    // 先に全ファイル分の目印を置き、終わったものから差し替える。待つ間に本文を書き進めても位置がずれない
    const uploads = files.map((file) => ({
      file,
      marker: `<!-- uploading ${file.name} ${crypto.randomUUID()} -->`,
    }));
    editor?.insertBlock(at, uploads.map(({ marker }) => marker).join("\n\n"));
    pendingUploads += uploads.length;
    for (const { file, marker } of uploads) {
      try {
        const { snippet } = await uploadMedia(slug, file);
        editor?.replaceText(marker, snippet);
        announce(`${file.name} をアップロードしました`);
      } catch (cause) {
        editor?.replaceText(marker, "");
        announce(
          `${file.name} をアップロードできませんでした: ${cause instanceof Error ? cause.message : cause}`,
        );
      } finally {
        pendingUploads -= 1;
      }
    }
  }

  /** Why leaving the current note now would lose work, or null when it is safe. */
  function reasonToStay(): string | null {
    // アップロードの完了時は表示中のエディタへ差し込むので、切り替えると元の記事に目印が残る
    if (pendingUploads > 0) {
      return "アップロードが終わってから記事を切り替えてください";
    }
    // 移った先の open が本文を差し替えるので、書き出せていない編集は消える
    if (saveState !== "saved") {
      return "保存できていない変更があるため、記事を切り替えませんでした";
    }
    return null;
  }

  /** Returns false when the switch was refused to keep unsaved work. */
  async function switchTo(slug: string): Promise<boolean> {
    // 記事を切り替える前に、待っている自動保存を書き出す。flush は衝突や失敗でも例外を投げない
    await flush();
    const reason = reasonToStay();
    if (reason) {
      announce(reason);
      return false;
    }
    await goto(`/editor/${slug}`);
    return true;
  }

  // ブラウザの戻る・進むは switchTo を通らないので、同じ確認をここでも行う
  beforeNavigate((navigation) => {
    // タブを閉じるなどページ自体を離れるときは beforeunload の確認に任せる
    if (navigation.willUnload || !navigation.to) return;
    if (saveState === "dirty" || saveState === "saving") {
      // 自動保存を待っているだけなら、書き出してから同じ移動をやり直す
      navigation.cancel();
      const target = navigation.to.url;
      // 戻る・進むを goto でやり直すと履歴に新しい項目が積まれ、元の項目へは戻れなくなる。
      // SvelteKit は取り消した戻る・進むの位置を元に戻すので、同じ幅だけ履歴を動かし直す
      const delta = navigation.type === "popstate" ? navigation.delta : null;
      void flush().then(() => {
        const reason = reasonToStay();
        if (reason) announce(reason);
        else if (delta !== null) history.go(delta);
        else void goto(target);
      });
      return;
    }
    const reason = reasonToStay();
    if (reason) {
      navigation.cancel();
      announce(reason);
    }
  });

  async function handleCreate(slug: string) {
    await createNote(slug);
    await refreshNotes();
    if (await switchTo(slug)) announce(`${slug}.md を作成しました`);
  }

  function isFindKey(event: KeyboardEvent): boolean {
    if (event.key.toLowerCase() !== "f" || event.shiftKey || event.altKey) {
      return false;
    }
    // macOS の Ctrl+F はカーソルを 1 文字進める操作なので、検索として扱わない
    return /Mac/.test(navigator.platform)
      ? event.metaKey && !event.ctrlKey
      : event.ctrlKey && !event.metaKey;
  }

  function inDialog(event: KeyboardEvent): boolean {
    return (
      event.target instanceof Element && event.target.closest("dialog") !== null
    );
  }

  function reloadPreview() {
    preview?.refresh();
  }

  $effect(() => {
    void open(data.slug);
  });

  onMount(() => {
    // 記事の保存でエディタ自身は再読み込みせず、プレビューだけを裏で読み込み直す。
    // エディタを離れた後も残ると、同じタブで開いた記事ページが再読み込みされなくなるので外す
    const hot = import.meta.hot;
    const onFullReload = (payload: { path?: string; triggeredBy?: string }) => {
      if (!isNoteChange(payload)) return;
      skipReload(payload);
      preview?.refresh();
    };
    hot?.on("vite:beforeFullReload", onFullReload);
    return () => hot?.off("vite:beforeFullReload", onFullReload);
  });

  onMount(() => {
    void refreshNotes();
    const onKeydown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "s") {
        event.preventDefault();
        void flush().then(() => {
          if (saveState === "saved") announce("保存しました");
        });
      }
      // ブラウザの検索に任せない。プレビューの iframe 内の一致へフォーカスが移り、
      // 検索を閉じた後の入力がエディタに届かなくなる。画面外の行は DOM に無く、検索にもかからない
      if (
        isFindKey(event) &&
        !event.defaultPrevented &&
        editor &&
        !inDialog(event)
      ) {
        event.preventDefault();
        editor.openSearch();
      }
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (saveState !== "saved" || pendingUploads > 0) event.preventDefault();
    };
    window.addEventListener("keydown", onKeydown);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("keydown", onKeydown);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  });
</script>

<svelte:head>
  <title>{note ? `${note.slug} | ` : ""}editor | 9rtm.dev</title>
</svelte:head>

<div class="grid h-dvh grid-rows-[auto_auto_1fr]">
  <header
    class="border-border/50 flex flex-wrap items-center gap-3 border-b px-4 py-2"
  >
    <span class="gradient-text text-sm tracking-wide">editor</span>
    <NoteSelect {notes} value={note?.slug ?? data.slug} onSelect={switchTo} />
    <Toolbar.Root aria-label="記事の操作" class="flex items-center gap-1.5">
      <Toolbar.Button class={buttonClass} onclick={() => dialog?.open()}>
        <FilePlus aria-hidden="true" class="size-4" />
        <span class="font-display">new</span>
      </Toolbar.Button>
      <Toolbar.Button
        class={buttonClass}
        aria-disabled={!note || saveState === "conflict" ? "true" : undefined}
        title="保存（⌘S）"
        onclick={() => {
          if (note && saveState !== "conflict") void flush();
        }}
      >
        <Save aria-hidden="true" class="size-4" />
        <span class="font-display">save</span>
      </Toolbar.Button>
      <Toolbar.Button
        class={buttonClass}
        aria-label="プレビューを再読み込み"
        title="プレビューを再読み込み"
        aria-disabled={!note ? "true" : undefined}
        onclick={reloadPreview}
      >
        <RotateCw aria-hidden="true" class="size-4" />
      </Toolbar.Button>
      {#if previewPath}
        <Toolbar.Link
          class={buttonClass}
          href={previewPath}
          target="_blank"
          aria-label="プレビューを新しいタブで開く"
          title="プレビューを新しいタブで開く"
        >
          <ExternalLink aria-hidden="true" class="size-4" />
        </Toolbar.Link>
      {/if}
    </Toolbar.Root>
    {#if note}
      <p
        class="text-muted font-display ml-auto flex items-center gap-2 text-xs"
      >
        {#if pendingUploads > 0}
          <span>uploading {pendingUploads}…</span>
        {/if}
        <span
          aria-hidden="true"
          class={[
            "size-2 rounded-full",
            saveState === "saved" && "bg-accent/60",
            (saveState === "dirty" || saveState === "saving") &&
              "bg-muted animate-pulse",
            (saveState === "conflict" || saveState === "error") && "bg-red-500",
          ]}
        ></span>
        <span>{saveLabel[saveState]}</span>
      </p>
    {/if}
  </header>

  {#if conflictSource !== null}
    <div
      class="border-border/50 bg-card-background-vivid flex flex-wrap items-center gap-3 border-b px-4 py-2 text-sm"
    >
      <p class="flex-1">
        この記事はエディタの外で変更されました。どちらの内容を残すか選んでください。
      </p>
      <button type="button" class={buttonClass} onclick={resolveWithDisk}>
        ディスクの内容を読み込む
      </button>
      <button type="button" class={buttonClass} onclick={resolveWithEditor}>
        エディタの内容で上書き
      </button>
    </div>
  {:else}
    <div></div>
  {/if}

  <main class="grid min-h-0 grid-rows-2 md:grid-cols-2 md:grid-rows-1">
    <section
      aria-label="エディタ"
      class="border-border/50 min-h-0 border-b md:border-r md:border-b-0"
    >
      {#if note}
        {#key note.slug}
          <MarkdownEditor
            bind:this={editor}
            initialSource={note.source}
            onChange={handleChange}
            onFiles={handleFiles}
          />
        {/key}
      {:else}
        <div
          class="text-muted flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm"
        >
          {#if loadError}
            <p>読み込めませんでした: {loadError}</p>
          {:else if data.slug}
            <p>読み込み中…</p>
          {:else}
            <p>上のメニューから記事を選ぶか、new で新しく作ります。</p>
            <p class="text-xs">
              画像や動画は、本文へドロップするか ⌘V
              で貼り付けるとアップロードされます。
            </p>
          {/if}
        </div>
      {/if}
    </section>
    <section aria-label="プレビュー" class="bg-background min-h-0">
      {#if previewPath}
        <NotePreview bind:this={preview} src={previewPath} />
      {/if}
    </section>
  </main>
</div>

<p role="status" class="sr-only">{announcement}</p>

<NewNoteDialog bind:this={dialog} onCreate={handleCreate} />
