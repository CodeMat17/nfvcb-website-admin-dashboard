import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireEditor } from "./lib/access";
import { longText, text } from "./lib/fields";
import { readSingle, requiredList, saveSingle } from "./lib/single";
import { notifySite } from "./lib/site";

/*
 * About the Board: mission, vision, statutory functions, philosophy,
 * strategic goals and history. Shown on /about and /about/vision.
 */

export const get = query({
  args: {},
  handler: async (ctx) => await readSingle(ctx, "about"),
});

export const getForEditor = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    return await readSingle(ctx, "about");
  },
});

export const save = mutation({
  args: {
    mission: v.string(),
    vision: v.string(),
    functions: v.array(v.string()),
    philosophy: v.array(v.string()),
    strategicGoals: v.array(v.string()),
    history: v.array(v.object({ year: v.string(), title: v.string(), body: v.string() })),
  },
  handler: async (ctx, input) => {
    await notifySite(ctx, "about");
    const admin = await requireEditor(ctx);
    const data = {
      mission: longText(input.mission, 600, "Mission"),
      vision: longText(input.vision, 600, "Vision"),
      functions: requiredList(input.functions, 300, 20, "Functions"),
      philosophy: requiredList(input.philosophy, 500, 20, "Philosophy"),
      strategicGoals: requiredList(input.strategicGoals, 400, 20, "Strategic goals"),
      history: input.history
        .filter((h) => h.year.trim() || h.title.trim() || h.body.trim())
        .slice(0, 30)
        .map((h, i) => ({
          year: text(h.year, 20, `Milestone ${i + 1} year`),
          title: text(h.title, 120, `Milestone ${i + 1} title`),
          body: longText(h.body, 500, `Milestone ${i + 1} description`),
        })),
    };
    await saveSingle(ctx, admin, "about", data, (d) => ({
      Mission: d.mission,
      Vision: d.vision,
      Functions: d.functions,
      Philosophy: d.philosophy,
      "Strategic goals": d.strategicGoals,
      History: d.history.map((h) => `${h.year}: ${h.title}. ${h.body}`),
    }));
  },
});
