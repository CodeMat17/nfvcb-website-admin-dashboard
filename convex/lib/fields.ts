import { ConvexError } from "convex/values";

/*
 * Input cleaning shared by the content modules: plain text only, trimmed,
 * length-capped. Errors are ConvexErrors so the dashboard shows the sentence.
 */

const clean = (value: string, max: number) =>
  value
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/** Required one-line text. */
export function text(value: string, max: number, label: string): string {
  const v = clean(value, max);
  if (!v) throw new ConvexError(`${label} is required.`);
  return v;
}

/** Optional one-line text: blank becomes undefined. */
export function optionalText(value: string | undefined, max: number): string | undefined {
  if (value === undefined) return undefined;
  return clean(value, max) || undefined;
}

/** Required multi-line text: keeps paragraph breaks. */
export function longText(value: string, max: number, label: string): string {
  const v = value
    .replace(/<[^>]*>/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
  if (!v) throw new ConvexError(`${label} is required.`);
  return v;
}

/** A list of one-line values, blanks dropped. */
export function textList(values: string[], max: number, limit = 20): string[] {
  return values.map((v) => clean(v, max)).filter(Boolean).slice(0, limit);
}

export function email(value: string): string {
  const v = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || v.length > 200) throw new ConvexError(`“${value}” is not an email address.`);
  return v;
}

export function url(value: string | undefined): string | undefined {
  const v = value?.trim();
  if (!v) return undefined;
  const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error();
    return u.toString();
  } catch {
    throw new ConvexError(`“${value}” is not a web address.`);
  }
}

/** Whole naira, zero or more. */
export function naira(value: number, label: string): number {
  if (!Number.isFinite(value) || value < 0 || !Number.isInteger(value)) {
    throw new ConvexError(`${label} must be a whole number of naira.`);
  }
  return value;
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/**
 * Moves one item up or down among its siblings (already sorted by `order`) by
 * swapping order values. Returns the pair to patch, or null at either end.
 */
export function swapWith<T extends { _id: string; order: number }>(siblings: T[], id: string, direction: "up" | "down") {
  const i = siblings.findIndex((s) => s._id === id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= siblings.length) return null;
  const a = siblings[i]!;
  const b = siblings[j]!;
  // Equal orders (from old data) would make the swap a no-op; space them out.
  const ao = a.order === b.order ? b.order + (direction === "up" ? -1 : 1) : b.order;
  return [
    { id: a._id, order: ao },
    { id: b._id, order: a.order },
  ] as const;
}

/** The order value that puts a new item last. */
export const nextOrder = (rows: { order: number }[]) => (rows.length ? Math.max(...rows.map((r) => r.order)) + 1 : 0);

/** An optional link: a site path ("/classification") or a full web address. */
export function link(value: string | undefined, label: string): string | undefined {
  const v = value?.trim();
  if (!v) return undefined;
  if (/^\/[^\s]*$/.test(v) && !v.startsWith("//")) return v.slice(0, 200);
  if (/^https?:\/\/[^\s]+$/i.test(v)) return v.slice(0, 300);
  throw new ConvexError(`${label}: use a site path such as /classification, or a full web address.`);
}
