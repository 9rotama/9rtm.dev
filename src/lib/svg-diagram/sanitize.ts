import type { Element, ElementContent, Properties } from "hast";
import { fromHtml } from "hast-util-from-html";
import { sanitize, type Schema } from "hast-util-sanitize";
import { toHtml } from "hast-util-to-html";
import { find, svg as svgSchema } from "property-information";
import {
  ALLOWED_ATTRIBUTES,
  ALLOWED_ELEMENTS,
  ALLOWED_PRESENTATION,
  FRAGMENT_ID,
  HREF_FRAGMENT,
  ROOT_MANAGED_ATTRIBUTES,
  SILENTLY_DROPPED_ATTRIBUTES,
  SILENTLY_DROPPED_ELEMENTS,
} from "./schema.ts";

export type SanitizeSvgOptions = {
  /** Prepended to every id and every `#id` reference inside the SVG. */
  idPrefix: string;
};

export type SanitizeSvgResult = {
  /** `null` when the source is not a single well-formed `<svg>` element. */
  svg: Element | null;
  /** Human-readable reasons for everything that was rejected or removed. */
  issues: string[];
};

const XML_DECLARATION = /^\uFEFF?\s*<\?xml[^>]*\?>/;
const SIMPLE_DOCTYPE = /^\s*<!DOCTYPE\s+svg[^>[]*>/i;

// Resource-loading or scriptable constructs that must never appear in any
// attribute or CSS value, regardless of the property they are attached to.
const FORBIDDEN_VALUE =
  /javascript:|vbscript:|data:|expression\s*\(|@import|-moz-binding|behavior\s*:|(?:^|[^\w-])(?:image-set|image|element|cross-fade|src)\s*\(|[\\<>{}]|\/\*/i;
const URL_FUNCTION = /url\(\s*(["']?)(.*?)\1\s*\)/gi;

function attributeName(property: string): string {
  return find(svgSchema, property).attribute;
}

function stringifyValue(value: Properties[string]): string | null {
  if (value === null || value === undefined || value === false) return null;
  if (value === true) return "";
  if (Array.isArray(value)) return value.join(" ");
  return String(value);
}

/**
 * Rewrites every `url(#id)` to the prefixed id. Returns null if the value
 * contains a url() that is not a same-document fragment, or any other
 * forbidden construct.
 */
function sanitizeValue(value: string, idPrefix: string): string | null {
  let unsafe = false;
  const rewritten = value.replace(URL_FUNCTION, (_match, _quote, target) => {
    const id =
      typeof target === "string" && target.startsWith("#")
        ? target.slice(1)
        : "";
    if (!FRAGMENT_ID.test(id)) {
      unsafe = true;
      return "";
    }
    return `url(#${idPrefix}${id})`;
  });
  if (unsafe) return null;
  // Anything still spelled like url( after the rewrite is a form we could not
  // parse (e.g. escapes, nested parens) and is treated as hostile.
  const withoutRefs = rewritten.replace(/url\(#[\w.-]+\)/g, "");
  if (/url\s*\(/i.test(withoutRefs) || FORBIDDEN_VALUE.test(withoutRefs)) {
    return null;
  }
  return rewritten;
}

function sanitizeStyle(
  style: string,
  idPrefix: string,
  report: (message: string) => void,
): string {
  const declarations: string[] = [];
  for (const raw of style.split(";")) {
    if (raw.trim() === "") continue;
    const colon = raw.indexOf(":");
    const property =
      colon === -1 ? raw.trim() : raw.slice(0, colon).trim().toLowerCase();
    const value = colon === -1 ? "" : raw.slice(colon + 1).trim();
    if (!ALLOWED_PRESENTATION.has(property)) {
      report(`removed style property "${property}"`);
      continue;
    }
    const safe = sanitizeValue(value, idPrefix);
    if (safe === null || safe === "") {
      report(`removed style "${property}: ${value}"`);
      continue;
    }
    declarations.push(`${property}:${safe}`);
  }
  return declarations.join(";");
}

function sanitizeProperties(
  element: Element,
  isRoot: boolean,
  idPrefix: string,
  report: (message: string) => void,
): Properties {
  const result: Properties = {};
  for (const [property, rawValue] of Object.entries(element.properties)) {
    const name = attributeName(property);
    const value = stringifyValue(rawValue);
    if (value === null) continue;
    const where = `<${element.tagName} ${name}>`;

    if (/^on/i.test(name)) {
      report(`removed event handler ${where}`);
      continue;
    }
    if (SILENTLY_DROPPED_ATTRIBUTES.has(name)) continue;
    if (isRoot && ROOT_MANAGED_ATTRIBUTES.has(name)) continue;
    if (!ALLOWED_ATTRIBUTES.has(name)) {
      report(`removed attribute ${where}`);
      continue;
    }

    if (name === "href" || name === "xlink:href") {
      const id = value.startsWith("#") ? value.slice(1) : "";
      if (!FRAGMENT_ID.test(id)) {
        report(`removed non-fragment ${where}="${value}"`);
        continue;
      }
      // Modern browsers accept plain href on every SVG element that links.
      result.href = `#${idPrefix}${id}`;
      continue;
    }
    if (name === "id") {
      if (!FRAGMENT_ID.test(value)) {
        report(`removed invalid id "${value}"`);
        continue;
      }
      result.id = `${idPrefix}${value}`;
      continue;
    }
    if (name === "style") {
      const style = sanitizeStyle(value, idPrefix, report);
      if (style) result.style = style;
      continue;
    }

    const safe = sanitizeValue(value, idPrefix);
    if (safe === null) {
      report(`removed unsafe value ${where}="${value}"`);
      continue;
    }
    result[property] = safe;
  }
  return result;
}

function sanitizeElement(
  element: Element,
  isRoot: boolean,
  idPrefix: string,
  report: (message: string) => void,
): Element | null {
  if (!ALLOWED_ELEMENTS.has(element.tagName)) {
    if (!SILENTLY_DROPPED_ELEMENTS.has(element.tagName)) {
      report(`removed element <${element.tagName}>`);
    }
    return null;
  }

  const children: ElementContent[] = [];
  for (const child of element.children) {
    if (child.type === "text") {
      children.push({ type: "text", value: child.value });
    } else if (child.type === "element") {
      const clean = sanitizeElement(child, false, idPrefix, report);
      if (clean) children.push(clean);
    }
    // Comments are dropped: they serve no purpose in the rendered page.
  }

  return {
    type: "element",
    tagName: element.tagName,
    properties: sanitizeProperties(element, isRoot, idPrefix, report),
    children,
  };
}

type PropertyDefinition = NonNullable<Schema["attributes"]>[string][number];

const finalGateSchema: Schema = {
  tagNames: [...ALLOWED_ELEMENTS],
  attributes: {
    "*": [...ALLOWED_ATTRIBUTES]
      .filter((name) => name !== "href" && name !== "xlink:href")
      .map((name): PropertyDefinition => find(svgSchema, name).property)
      .concat([["href", HREF_FRAGMENT]]),
  },
  protocols: {},
  clobber: [],
  required: {},
  ancestors: {},
  strip: ["script", "style", "foreignObject", "iframe", "object", "embed"],
  allowComments: false,
  allowDoctypes: false,
};

/**
 * Parses an SVG document and returns an allowlist-sanitized hast element.
 *
 * Everything that is removed is listed in `issues` so callers can decide
 * whether to fail; the returned element is safe to embed either way.
 */
export function sanitizeSvg(
  source: string,
  options: SanitizeSvgOptions,
): SanitizeSvgResult {
  const issues: string[] = [];
  const report = (message: string) => issues.push(message);

  const body = source.replace(XML_DECLARATION, "").replace(SIMPLE_DOCTYPE, "");
  const fragment = fromHtml(body, {
    fragment: true,
    onerror(error) {
      report(`parse error: ${error.reason} (${error.line}:${error.column})`);
    },
  });

  const significant = fragment.children.filter(
    (node) =>
      node.type !== "comment" &&
      !(node.type === "text" && node.value.trim() === ""),
  );
  const [root] = significant;
  if (
    significant.length !== 1 ||
    root.type !== "element" ||
    root.tagName !== "svg"
  ) {
    report("expected exactly one <svg> root element");
    return { svg: null, issues };
  }

  const clean = sanitizeElement(root, true, options.idPrefix, report);
  if (!clean) return { svg: null, issues };
  if (typeof clean.properties.viewBox !== "string") {
    report("<svg> must have a viewBox");
  }

  // Defense in depth: run the battle-tested hast sanitizer with the same
  // allowlist. It must be a no-op; a difference means our pass has a gap.
  const gated = sanitize(clean, finalGateSchema) as Element;
  if (toHtml(gated) !== toHtml(clean)) {
    report("final sanitizer changed the output (allowlist mismatch)");
    return { svg: gated, issues };
  }
  return { svg: clean, issues };
}
