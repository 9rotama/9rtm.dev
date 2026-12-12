<script lang="ts">
  import { NOTE_SLUG_PATTERN } from "#lib/note-editor/shared.ts";

  type Props = {
    /** Resolves when created; rejects with a message to show under the field. */
    onCreate: (slug: string) => Promise<void>;
  };

  const { onCreate }: Props = $props();

  let dialog: HTMLDialogElement;
  let input = $state<HTMLInputElement>();
  let slug = $state("");
  let errorMessage = $state("");
  let submitting = $state(false);

  export function open() {
    slug = "";
    errorMessage = "";
    dialog.showModal();
  }

  function showError(message: string) {
    errorMessage = message;
    input?.setCustomValidity(message);
    input?.focus();
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (!NOTE_SLUG_PATTERN.test(slug)) {
      showError("英小文字・数字・ハイフンで入力してください");
      return;
    }
    submitting = true;
    try {
      await onCreate(slug);
      dialog.close();
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      submitting = false;
    }
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="new-note-title"
  {...{ closedby: "any" }}
  class="new-note-dialog border-border/50 from-card-background-dark to-card-background-vivid-light text-foreground shadow-shadow/50 m-auto w-[min(28rem,calc(100%-2rem))] rounded-2xl border bg-gradient-to-b p-6 shadow-lg"
>
  <h1 id="new-note-title" class="gradient-text text-sm tracking-wide">
    new note
  </h1>
  <form class="mt-5 flex flex-col" onsubmit={submit} novalidate>
    <label for="new-note-slug" class="text-sm">スラッグ</label>
    <!-- showModal() は autofocus の付いた欄へフォーカスを移す。ダイアログを開いたら最初の欄に入力できるのが期待どおりなので警告を抑える -->
    <!-- svelte-ignore a11y_autofocus -->
    <input
      bind:this={input}
      bind:value={slug}
      oninput={() => {
        errorMessage = "";
        input?.setCustomValidity("");
      }}
      id="new-note-slug"
      name="slug"
      type="text"
      required
      pattern="[a-z0-9]+(-[a-z0-9]+)*"
      autocomplete="off"
      autocapitalize="none"
      spellcheck="false"
      enterkeyhint="done"
      aria-describedby="new-note-slug-help new-note-slug-error"
      aria-invalid={errorMessage ? "true" : undefined}
      class="border-border-solid bg-background font-code focus-visible:outline-accent mt-1 rounded-lg border px-3 py-2 text-base user-invalid:border-red-500 focus-visible:outline-2 focus-visible:outline-offset-2"
      {...{ autocorrect: "off" }}
      autofocus
    />
    <p id="new-note-slug-help" class="text-muted mt-1 text-xs">
      英小文字・数字・ハイフン。<code class="font-code"
        >contents/notes/&lt;スラッグ&gt;.md</code
      > を作り、URL にもなります。
    </p>
    <p
      id="new-note-slug-error"
      aria-live="polite"
      class="mt-1 min-h-4 text-xs text-red-500"
    >
      {errorMessage}
    </p>
    <div class="mt-4 flex justify-end gap-2">
      <button
        type="button"
        onclick={() => dialog.close()}
        class="text-muted hover:text-foreground focus-visible:outline-accent font-display cursor-pointer rounded-full px-4 py-2 text-xs focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        cancel
      </button>
      <button
        type="submit"
        disabled={submitting}
        class="from-background to-accent/40 border-border/50 text-foreground focus-visible:outline-accent font-display cursor-pointer rounded-full border bg-gradient-to-b px-4 py-2 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-progress disabled:opacity-60"
      >
        create
      </button>
    </div>
  </form>
</dialog>

<style>
  /* :modal と ::backdrop の両方が要る。片方だけだと、ダイアログ上のスクロールが背後のページへ伝わる */
  .new-note-dialog:modal {
    overscroll-behavior: contain;
  }
  .new-note-dialog::backdrop {
    overflow: hidden;
    overscroll-behavior: contain;
    background: oklch(0 0 0 / 0.3);
    backdrop-filter: blur(4px);
  }
</style>
