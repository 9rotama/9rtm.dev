/**
 * Adds clickjacking protection to HTML responses.
 *
 * Prerendered pages carry their CSP in a <meta> tag, where frame-ancestors
 * has no effect, so it is sent as a header here. It is appended rather than
 * set: dynamic pages already have SvelteKit's CSP header, and a second
 * policy is enforced alongside the first. "self" because the dev-only note
 * editor previews notes in a same-origin iframe.
 */
export function withFrameProtection(response: Response): Response {
  if (!response.headers.get("Content-Type")?.includes("text/html"))
    return response;
  // Responses from fetch (assets) have immutable headers.
  const protectedResponse = new Response(response.body, response);
  protectedResponse.headers.append(
    "Content-Security-Policy",
    "frame-ancestors 'self'",
  );
  protectedResponse.headers.set("X-Frame-Options", "SAMEORIGIN");
  return protectedResponse;
}
