<script lang="ts">
  import type { NoteSummary } from "#lib/note-editor/shared.ts";
  import Check from "@lucide/svelte/icons/check";
  import ChevronsUpDown from "@lucide/svelte/icons/chevrons-up-down";
  import NotebookText from "@lucide/svelte/icons/notebook-text";
  import { Select } from "bits-ui";

  type Props = {
    notes: NoteSummary[];
    value: string | null;
    onSelect: (slug: string) => void;
  };

  const { notes, value, onSelect }: Props = $props();

  const labelOf = (note: NoteSummary) => note.title || note.slug;
  const items = $derived(
    notes.map((note) => ({ value: note.slug, label: labelOf(note) })),
  );
  const selected = $derived(notes.find((note) => note.slug === value));
</script>

<Select.Root
  type="single"
  {items}
  value={value ?? ""}
  onValueChange={(slug) => {
    if (slug && slug !== value) onSelect(slug);
  }}
>
  <Select.Trigger
    aria-label="編集する記事"
    class="to-card-background-dark from-card-background-vivid-light border-border text-foreground hover:from-card-background-dark hover:to-card-background-vivid-light shadow-shadow/30 focus-visible:outline-accent flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-full border bg-gradient-to-b px-3 py-1.5 text-sm shadow-[0_3px_2px_0] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 sm:max-w-sm"
  >
    <NotebookText aria-hidden="true" class="text-muted size-4 shrink-0" />
    <span class="min-w-0 flex-1 truncate text-left">
      {selected ? labelOf(selected) : "記事を選ぶ"}
    </span>
    <ChevronsUpDown aria-hidden="true" class="text-muted size-4 shrink-0" />
  </Select.Trigger>
  <Select.Portal>
    <Select.Content
      sideOffset={8}
      class="border-border/50 bg-background shadow-shadow/50 z-50 max-h-[min(24rem,var(--bits-select-content-available-height))] w-[var(--bits-select-anchor-width)] min-w-64 overflow-y-auto overscroll-contain rounded-2xl border p-1 shadow-lg"
    >
      <Select.Viewport>
        {#each notes as note (note.slug)}
          <Select.Item
            value={note.slug}
            label={labelOf(note)}
            class="data-highlighted:bg-accent/15 flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm outline-none select-none"
          >
            {#snippet children({ selected: isSelected })}
              <span class="flex min-w-0 flex-1 flex-col">
                <span class="truncate">{labelOf(note)}</span>
                <span class="text-muted font-code truncate text-xs"
                  >{note.slug}</span
                >
              </span>
              {#if isSelected}
                <Check aria-hidden="true" class="text-accent size-4 shrink-0" />
              {/if}
            {/snippet}
          </Select.Item>
        {/each}
      </Select.Viewport>
    </Select.Content>
  </Select.Portal>
</Select.Root>
