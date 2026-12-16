import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireEditor } from "./lib/access";
import { longText, text } from "./lib/fields";
import { readSingle, requiredList, saveSingle } from "./lib/single";
import { notifySite } from "./lib/site";

/* The strategic action plan. Public shape matches actionPlan in nfvcb2/lib/data/charter.ts (numbered in order). */

export const get = query({
  args: {},
  handler: async (ctx) => {
    const doc = await readSingle(ctx, "actionPlan");
    return doc ? doc.objectives.map((o, i) => ({ no: i + 1, ...o })) : null;
  },
});

export const getForEditor = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    return await readSingle(ctx, "actionPlan");
  },
});

export const save = mutation({
  args: {
    objectives: v.array(v.object({ title: v.string(), objective: v.string(), strategies: v.array(v.string()) })),
  },
  handler: async (ctx, { objectives }) => {
    await notifySite(ctx, "actionPlan");
    const admin = await requireEditor(ctx);
    if (objectives.length === 0) throw new ConvexError("Keep at least one objective.");
    const clean = objectives.slice(0, 20).map((o, i) => {
      const title = text(o.title, 160, `Objective ${i + 1} title`);
      return {
        title,
        objective: longText(o.objective, 1200, `${title}: description`),
        strategies: requiredList(o.strategies, 500, 20, `${title}: strategies`),
      };
    });
    await saveSingle(ctx, admin, "actionPlan", { objectives: clean }, (d) =>
      Object.fromEntries(d.objectives.map((o, i) => [`${i + 1}. ${o.title}`, [o.objective, ...o.strategies]])),
    );
  },
});
