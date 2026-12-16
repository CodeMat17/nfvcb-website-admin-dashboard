import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireEditor } from "./lib/access";
import { link, optionalText, text } from "./lib/fields";
import { readSingle, saveSingle } from "./lib/single";
import { notifySite } from "./lib/site";
import { DEPARTMENT_ICONS } from "./lib/departmentIcons";

/* The Board's departments, numbered in order. Shown on /about/departments (and counted on /about). */

export const get = query({
  args: {},
  handler: async (ctx) => {
    const doc = await readSingle(ctx, "departments");
    if (!doc) return null;
    return doc.items.map((d, i) => ({
      no: String(i + 1).padStart(2, "0"),
      name: d.name,
      icon: d.icon,
      summary: d.summary,
      ...(d.linkLabel && d.linkHref ? { link: { label: d.linkLabel, href: d.linkHref } } : {}),
    }));
  },
});

export const getForEditor = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    return await readSingle(ctx, "departments");
  },
});

export const save = mutation({
  args: {
    items: v.array(
      v.object({
        name: v.string(),
        icon: v.string(),
        summary: v.string(),
        linkLabel: v.optional(v.string()),
        linkHref: v.optional(v.string()),
      })
    ),
  },
  handler: async (ctx, { items }) => {
    await notifySite(ctx, "departments");
    const admin = await requireEditor(ctx);
    if (items.length === 0) throw new ConvexError("Keep at least one department.");
    const clean = items.slice(0, 30).map((d, i) => {
      const name = text(d.name, 120, `Department ${i + 1} name`);
      const linkLabel = optionalText(d.linkLabel, 60);
      const linkHref = link(d.linkHref, `${name} link`);
      if (Boolean(linkLabel) !== Boolean(linkHref)) {
        throw new ConvexError(`${name}: give the link both a label and an address, or leave both empty.`);
      }
      return {
        name,
        icon: d.icon in DEPARTMENT_ICONS ? d.icon : "Settings",
        summary: text(d.summary, 400, `${name}: summary`),
        ...(linkLabel && linkHref ? { linkLabel, linkHref } : {}),
      };
    });
    await saveSingle(ctx, admin, "departments", { items: clean }, (d) =>
      Object.fromEntries(
        d.items.map((x, i) => [
          `${String(i + 1).padStart(2, "0")} ${x.name}`,
          `${x.summary}${x.linkHref ? ` (link: ${x.linkLabel} → ${x.linkHref})` : ""}`,
        ]),
      ),
    );
  },
});
