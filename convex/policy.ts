import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireEditor } from "./lib/access";
import { longText, text } from "./lib/fields";
import { readSingle, requiredList, saveSingle } from "./lib/single";
import { notifySite } from "./lib/site";

/* The censorship & classification policy page's lists. */

export const get = query({
  args: {},
  handler: async (ctx) => await readSingle(ctx, "policy"),
});

export const getForEditor = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    return await readSingle(ctx, "policy");
  },
});

export const save = mutation({
  args: {
    considerations: v.array(v.string()),
    criteria: v.array(v.string()),
    regulationsLabel: v.string(),
    regulationsIntro: v.string(),
    regulations: v.array(v.string()),
  },
  handler: async (ctx, input) => {
    await notifySite(ctx, "policy");
    const admin = await requireEditor(ctx);
    const data = {
      considerations: requiredList(input.considerations, 300, 20, "Main considerations"),
      criteria: requiredList(input.criteria, 300, 30, "Censorship criteria"),
      regulationsLabel: text(input.regulationsLabel, 60, "Regulations label"),
      regulationsIntro: longText(input.regulationsIntro, 800, "Regulations introduction"),
      regulations: requiredList(input.regulations, 200, 30, "Regulations"),
    };
    await saveSingle(ctx, admin, "policy", data, (d) => ({
      "Main considerations": d.considerations,
      "Censorship criteria": d.criteria,
      "Regulations label": d.regulationsLabel,
      "Regulations introduction": d.regulationsIntro,
      Regulations: d.regulations,
    }));
  },
});
