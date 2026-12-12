import { expect, it } from "vitest";
import { isExternalLink } from "../src/lib/external-link.ts";

const BASE_URL = "https://9rtm.dev";

it.each([
  "https://example.com/",
  "http://example.com/path#section",
  "//example.com/path",
  "https://media.9rtm.dev/image.png",
])("treats %s as external", (href) => {
  expect(isExternalLink(href, BASE_URL)).toBe(true);
});

it.each([
  "/notes/like-button",
  "like-button",
  "#heading",
  "?tag=svelte",
  "https://9rtm.dev/notes/like-button",
  "mailto:test@example.com",
  "https://",
  "",
  undefined,
])("keeps %s in the same tab", (href) => {
  expect(isExternalLink(href, BASE_URL)).toBe(false);
});
