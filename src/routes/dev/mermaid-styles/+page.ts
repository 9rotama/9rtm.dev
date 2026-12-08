import { error } from "@sveltejs/kit";

// Temporary page for choosing the mermaid diagram style. Remove before merge.
export const prerender = false;

export const load = () => {
  if (!import.meta.env.DEV) error(404);
};
