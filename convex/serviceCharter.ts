import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireEditor } from "./lib/access";
import { slugify, text } from "./lib/fields";
import { readSingle, requiredList, saveSingle } from "./lib/single";
import { notifySite } from "./lib/site";
import { CHARTER_ICONS } from "./lib/charterIcons";

/* The service charter's commitments, by client group. Public shape matches charterSections in nfvcb2/lib/data/charter.ts. */


export const get = query({
  args: {},
  handler: async (ctx) => {
    const doc = await readSingle(ctx, "serviceCharter");
    return doc ? doc.sections.map(({ key, ...s }) => ({ id: key, ...s })) : null;
  },
});

export const getForEditor = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    return await readSingle(ctx, "serviceCharter");
  },
});

export const save = mutation({
  args: {
    sections: v.array(
      v.object({ key: v.optional(v.string()), title: v.string(), icon: v.string(), intro: v.string(), items: v.array(v.string()) })
    ),
  },
  handler: async (ctx, { sections }) => {
    await notifySite(ctx, "serviceCharter");
    const admin = await requireEditor(ctx);
    if (sections.length === 0) throw new ConvexError("Keep at least one client group.");
    const keys = new Set<string>();
    const clean = sections.slice(0, 12).map((s, i) => {
      const title = text(s.title, 100, `Group ${i + 1} title`);
      // Keys anchor the page's sections; keep existing ones, derive new ones.
      let key = s.key || slugify(title) || `group-${i + 1}`;
      while (keys.has(key)) key = `${key}-2`;
      keys.add(key);
      return {
        key,
        title,
        icon: (CHARTER_ICONS as readonly string[]).includes(s.icon) ? s.icon : "Users",
        intro: text(s.intro, 300, `${title}: introduction`),
        items: requiredList(s.items, 400, 30, title),
      };
    });
    await saveSingle(ctx, admin, "serviceCharter", { sections: clean }, (d) =>
      Object.fromEntries(d.sections.map((s) => [s.title, [s.intro, ...s.items]])),
    );
  },
});
