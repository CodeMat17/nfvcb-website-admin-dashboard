import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireEditor } from "./lib/access";
import { text, textList } from "./lib/fields";
import { readSingle, requiredList, saveSingle } from "./lib/single";
import { notifySite } from "./lib/site";

/* Infringements listed on the Law Enforcement page. */

export const get = query({
  args: {},
  handler: async (ctx) => await readSingle(ctx, "enforcement"),
});

export const getForEditor = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    return await readSingle(ctx, "enforcement");
  },
});

export const save = mutation({
  args: {
    major: v.array(v.string()),
    groups: v.array(v.object({ group: v.string(), items: v.array(v.string()) })),
  },
  handler: async (ctx, input) => {
    await notifySite(ctx, "enforcement");
    const admin = await requireEditor(ctx);
    const data = {
      major: requiredList(input.major, 300, 12, "Major infringements"),
      groups: input.groups
        .slice(0, 10)
        .map((g, i) => ({ group: text(g.group, 100, `Group ${i + 1} name`), items: textList(g.items, 300, 30) }))
        .filter((g) => g.items.length > 0),
    };
    await saveSingle(ctx, admin, "enforcement", data, (d) => ({
      "Major infringements": d.major,
      ...Object.fromEntries(d.groups.map((g) => [g.group, g.items])),
    }));
  },
});
