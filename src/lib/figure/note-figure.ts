export const FIGURE_ELEMENT = "note-figure";

/**
 * Registers the host element of inlined figures.
 *
 * On a full page load the HTML parser attaches the declarative shadow root
 * and this element has nothing to do. After client-side navigation, Svelte
 * inserts the figure through `{@html}`, which parses like `innerHTML` and
 * leaves `<template shadowrootmode>` as an inert template; the element then
 * attaches the shadow root from that template itself. The content was
 * sanitized at build time, so cloning it is safe.
 */
export function defineNoteFigure(): void {
  if (customElements.get(FIGURE_ELEMENT)) return;
  customElements.define(
    FIGURE_ELEMENT,
    class extends HTMLElement {
      connectedCallback() {
        if (this.shadowRoot) return;
        const template = this.querySelector(
          ":scope > template[shadowrootmode]",
        );
        if (!(template instanceof HTMLTemplateElement)) return;
        this.attachShadow({ mode: "open" }).append(
          template.content.cloneNode(true),
        );
        template.remove();
      }
    },
  );
}
