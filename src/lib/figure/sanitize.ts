import type { Element, ElementContent, Properties, Root } from "hast";
import { fromHtml } from "hast-util-from-html";
import { sanitize, type Schema } from "hast-util-sanitize";
import { toHtml } from "hast-util-to-html";
import { find, html as htmlInfo, svg as svgInfo } from "property-information";
import { sanitizeStyleAttribute, sanitizeStylesheet } from "./css.ts";
import {
  FRAGMENT_ID,
  GLOBAL_ATTRIBUTES,
  HREF_FRAGMENT,
  HTML_ELEMENT_ATTRIBUTES,
  HTML_ELEMENTS,
  MANAGED_LINK_ATTRIBUTES,
  SILENTLY_DROPPED_ATTRIBUTES,
  SILENTLY_DROPPED_ELEMENTS,
  SVG_ATTRIBUTES,
  SVG_ELEMENTS,
} from "./schema.ts";

export type SanitizeFigureResult = {
  /** The sanitized nodes; top-level `<style>` elements come first. */
  root: Root;
  /** Human-readable reasons for everything that was rejected or removed. */
  issues: string[];
};

type Space = "html" | "svg";
type Report = (message: string) => void;

const URL_FUNCTION = /url\(\s*(["']?)(.*?)\1\s*\)/gi;
// Resource-loading or scriptable constructs that must never appear in an SVG
// presentation value.
const FORBIDDEN_SVG_VALUE =
  /javascript:|vbscript:|data:|expression\s*\(|(?<![\w-])(?:image-set|image|element|cross-fade|src)\s*\(|[\\<>]|\/\*/i;
const SITE_RELATIVE = /^\/(?![/\\])[^\\\s]*$/;

function attributeName(property: string, space: Space): string {
  return find(space === "svg" ? svgInfo : htmlInfo, property).attribute;
}

function stringifyValue(value: Properties[string]): string | null {
  if (value === null || value === undefined || value === false) return null;
  if (value === true) return "";
  if (Array.isArray(value)) return value.join(" ");
  return String(value);
}

function isSafeSvgValue(value: string): boolean {
  for (const [, , target] of value.matchAll(URL_FUNCTION)) {
    if (!target.startsWith("#") || !FRAGMENT_ID.test(target.slice(1)))
      return false;
  }
  // Anything still spelled like url( is a form we could not parse (escapes,
  // nested parens) and is treated as hostile.
  const rest = value.replace(URL_FUNCTION, "");
  return !/url\s*\(/i.test(rest) && !FORBIDDEN_SVG_VALUE.test(rest);
}

/** Only http(s) URLs and paths on this site are allowed as link targets. */
function sanitizeLink(
  href: string,
): { href: string; external: boolean } | null {
  if (SITE_RELATIVE.test(href)) return { href, external: false };
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  return { href: url.href, external: true };
}

function isAllowedAttribute(tag: string, name: string, space: Space): boolean {
  if (GLOBAL_ATTRIBUTES.has(name)) return true;
  if (space === "svg") return SVG_ATTRIBUTES.has(name);
  return HTML_ELEMENT_ATTRIBUTES[tag]?.has(name) ?? false;
}

function sanitizeProperties(
  element: Element,
  space: Space,
  report: Report,
): Properties {
  const tag = element.tagName;
  const isLink = space === "html" && tag === "a";
  const result: Properties = {};
  for (const [property, rawValue] of Object.entries(element.properties)) {
    const name = attributeName(property, space);
    const value = stringifyValue(rawValue);
    if (value === null) continue;
    const where = `<${tag} ${name}>`;

    if (/^on/i.test(name)) {
      report(`removed event handler ${where}`);
      continue;
    }
    if (SILENTLY_DROPPED_ATTRIBUTES.has(name)) continue;
    if (isLink && MANAGED_LINK_ATTRIBUTES.has(name)) continue;
    if (!isAllowedAttribute(tag, name, space)) {
      report(`removed attribute ${where}`);
      continue;
    }

    if (name === "id") {
      if (!FRAGMENT_ID.test(value)) {
        report(`removed invalid id "${value}"`);
        continue;
      }
      result.id = value;
      continue;
    }
    if (name === "style") {
      const style = sanitizeStyleAttribute(value, (message) =>
        report(`${message} in ${where}`),
      );
      if (style) result.style = style;
      continue;
    }
    if (isLink && name === "href") {
      const link = sanitizeLink(value);
      if (!link) {
        report(`removed unsafe link ${where}="${value}"`);
        continue;
      }
      result.href = link.href;
      if (link.external) {
        result.target = "_blank";
        result.rel = ["noopener", "noreferrer"];
      }
      continue;
    }
    if (space === "svg" && (name === "href" || name === "xlink:href")) {
      if (!HREF_FRAGMENT.test(value)) {
        report(`removed non-fragment ${where}="${value}"`);
        continue;
      }
      // Modern browsers accept plain href on every SVG element that links.
      result.href = value;
      continue;
    }
    if (space === "svg" && !GLOBAL_ATTRIBUTES.has(name)) {
      if (!isSafeSvgValue(value)) {
        report(`removed unsafe value ${where}="${value}"`);
        continue;
      }
    }
    result[property] = rawValue;
  }
  return result;
}

function sanitizeElement(
  element: Element,
  parentSpace: Space,
  report: Report,
): Element | null {
  const tag = element.tagName;
  const allowed =
    parentSpace === "svg" ? SVG_ELEMENTS.has(tag) : HTML_ELEMENTS.has(tag);
  if (!allowed) {
    if (!SILENTLY_DROPPED_ELEMENTS.has(tag)) {
      report(`removed element <${tag}>`);
    }
    return null;
  }
  const space: Space = tag === "svg" ? "svg" : parentSpace;

  const children: ElementContent[] = [];
  for (const child of element.children) {
    if (child.type === "text") {
      children.push({ type: "text", value: child.value });
    } else if (child.type === "element") {
      const clean = sanitizeElement(child, space, report);
      if (clean) children.push(clean);
    }
    // Comments are dropped: they serve no purpose in the rendered page.
  }

  return {
    type: "element",
    tagName: tag,
    properties: sanitizeProperties(element, space, report),
    children,
  };
}

function sanitizeStyleElement(
  element: Element,
  report: Report,
): Element | null {
  if (Object.keys(element.properties).length > 0) {
    report("removed attributes of <style>");
  }
  const css = element.children
    .map((child) => (child.type === "text" ? child.value : ""))
    .join("");
  const clean = sanitizeStylesheet(css, report);
  if (clean === null) return null;
  return {
    type: "element",
    tagName: "style",
    properties: {},
    children: [{ type: "text", value: clean }],
  };
}

type PropertyDefinition = NonNullable<Schema["attributes"]>[string][number];

function properties(names: Iterable<string>, space: Space) {
  return [...names].map(
    (name): PropertyDefinition =>
      find(space === "svg" ? svgInfo : htmlInfo, name).property,
  );
}

const svgGateAttributes = properties(
  [...SVG_ATTRIBUTES].filter((n) => n !== "href" && n !== "xlink:href"),
  "svg",
).concat([["href", HREF_FRAGMENT]]);

const finalGateSchema: Schema = {
  tagNames: [...HTML_ELEMENTS, ...SVG_ELEMENTS, "style"],
  attributes: {
    "*": properties(GLOBAL_ATTRIBUTES, "html"),
    ...Object.fromEntries(
      Object.entries(HTML_ELEMENT_ATTRIBUTES).map(([tag, names]) => [
        tag,
        properties(names, "html"),
      ]),
    ),
    a: ["href", ["target", "_blank"], ["rel", "noopener", "noreferrer"]],
    ...Object.fromEntries(
      [...SVG_ELEMENTS].map((tag) => [tag, svgGateAttributes]),
    ),
  },
  protocols: { href: ["http", "https"] },
  clobber: [],
  clobberPrefix: "",
  required: {},
  ancestors: {},
  strip: ["script"],
  allowComments: false,
  allowDoctypes: false,
};

/**
 * Parses figure HTML and returns allowlist-sanitized hast nodes.
 *
 * `<style>` is only allowed at the top level, because the figure is rendered
 * inside its own shadow root and the stylesheet applies to all of it.
 * Everything that is removed is listed in `issues` so callers can decide
 * whether to fail; the returned nodes are safe to embed either way.
 */
export function sanitizeFigure(source: string): SanitizeFigureResult {
  const issues: string[] = [];
  const report: Report = (message) => issues.push(message);

  const fragment = fromHtml(source, {
    fragment: true,
    onerror(error) {
      report(`parse error: ${error.reason} (${error.line}:${error.column})`);
    },
  });

  const styles: Element[] = [];
  const content: Root["children"] = [];
  for (const node of fragment.children) {
    if (node.type === "text") {
      content.push({ type: "text", value: node.value });
    } else if (node.type === "element" && node.tagName === "style") {
      const clean = sanitizeStyleElement(node, report);
      if (clean) styles.push(clean);
    } else if (node.type === "element") {
      const clean = sanitizeElement(node, "html", report);
      if (clean) content.push(clean);
    }
    // Comments and doctypes are dropped.
  }
  if (!content.some((node) => node.type === "element")) {
    report("figure has no content element");
  }

  const root: Root = { type: "root", children: [...styles, ...content] };

  // Defense in depth: run the battle-tested hast sanitizer with the same
  // allowlist. It must be a no-op; a difference means our pass has a gap.
  const gated = sanitize(root, finalGateSchema) as Root;
  if (toHtml(gated) !== toHtml(root)) {
    report("final sanitizer changed the output (allowlist mismatch)");
    return { root: gated, issues };
  }
  return { root, issues };
}
