/** Whether `href` navigates to an HTTP(S) page outside the origin of `baseUrl`. */
export function isExternalLink(
  href: string | null | undefined,
  baseUrl: string,
): boolean {
  if (!href || !URL.canParse(href, baseUrl)) return false;
  const url = new URL(href, baseUrl);
  // mailto: などは origin が "null" になり、オリジンの比較だけでは外部扱いになる。
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  return url.origin !== new URL(baseUrl).origin;
}
