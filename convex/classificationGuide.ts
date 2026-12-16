import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireEditor } from "./lib/access";
import { longText } from "./lib/fields";
import { readSingle, requiredList, saveSingle } from "./lib/single";
import { notifySite } from "./lib/site";
import { RATINGS } from "./lib/ratings";

/*
 * Guidance text on the Classification page and the homepage symbol spotlight:
 * what each classification symbol means, and what an online-classification
 * cover letter must contain.
 */

export const get = query({
  args: {},
  handler: async (ctx) => await readSingle(ctx, "classificationGuide"),
});

export const getForEditor = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    return await readSingle(ctx, "classificationGuide");
  },
});

export const save = mutation({
  args: {
    ratings: v.array(v.object({ code: v.string(), desc: v.string() })),
    onlineLetter: v.array(v.string()),
  },
  handler: async (ctx, input) => {
    await notifySite(ctx, "classificationGuide");
    const admin = await requireEditor(ctx);
    // One description per statutory symbol, in the official order.
    const ratings = RATINGS.map((r) => {
      const row = input.ratings.find((x) => x.code === r.code);
      if (!row) throw new ConvexError(`Describe the ${r.code} symbol.`);
      return { code: r.code as string, desc: longText(row.desc, 400, `${r.code} description`) };
    });
    const data = { ratings, onlineLetter: requiredList(input.onlineLetter, 200, 20, "Cover letter contents") };
    await saveSingle(ctx, admin, "classificationGuide", data, (d) => ({
      ...Object.fromEntries(d.ratings.map((r) => [`${r.code} symbol`, r.desc])),
      "Cover letter contents": d.onlineLetter,
    }));
  },
});
