import { dev } from "$app/env";
import { error } from "@sveltejs/kit";
import type { PageLoad } from "./$types";

// 保存 API は vite dev にしかないので、本番では prerender もせず 404 にする
export const prerender = false;
export const ssr = false;

export const load: PageLoad = ({ params }) => {
  if (!dev) error(404, "Not found");
  return { slug: params.slug ?? null };
};
