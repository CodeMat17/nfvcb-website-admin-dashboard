import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { requireEditor } from "./lib/access";
import { auditContent, diff } from "./lib/audit";
import { naira, text } from "./lib/fields";
import { notifySite } from "./lib/site";

/*
 * The classification fee schedule: one document, edited as a whole.
 * Public shape matches the fee exports in nfvcb2/lib/data/classification.ts.
 */

function toPublic(d: Doc<"classificationFees">) {
  const { _id, _creationTime, ...rest } = d;
  void _id;
  void _creationTime;
  return rest;
}

export const get = query({
  args: {},
  handler: async (ctx) => {
    const doc = await ctx.db.query("classificationFees").first();
    return doc ? toPublic(doc) : null;
  },
});

export const getForEditor = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    return await ctx.db.query("classificationFees").first();
  },
});

const ngn = (n: number) => `₦${n.toLocaleString("en-NG")}`;

/** Each part of the schedule as text, so the audit trail shows old and new figures. */
function forAudit(d: Omit<Doc<"classificationFees">, "_id" | "_creationTime">) {
  return {
    "Film fees": d.filmFees.map((r) => `${r.runtime}: ${ngn(r.local)} / ${ngn(r.english)} / ${ngn(r.foreign)}`),
    "Public exhibition surcharge": `${Math.round(d.publicExhibitionSurcharge * 100)}%`,
    "Fast-track fee": ngn(d.fastTrackFee),
    "Online classification fee": ngn(d.onlineClassificationFee),
    "Trailer fees": d.trailerFees.map((t) => `${t.label}: ${ngn(t.amount)}`),
    "Other fees": d.otherFees.map((o) => `${o.label}: ${o.value}`),
  };
}

export const save = mutation({
  args: {
    filmFees: v.array(
      v.object({ item: v.string(), runtime: v.string(), local: v.number(), english: v.number(), foreign: v.number() })
    ),
    publicExhibitionSurcharge: v.number(),
    fastTrackFee: v.number(),
    onlineClassificationFee: v.number(),
    trailerFees: v.array(v.object({ label: v.string(), amount: v.number() })),
    otherFees: v.array(v.object({ label: v.string(), value: v.string() })),
  },
  handler: async (ctx, input) => {
    await notifySite(ctx, "classificationFees");
    const admin = await requireEditor(ctx);
    if (input.publicExhibitionSurcharge < 0 || input.publicExhibitionSurcharge > 5) {
      throw new Error("The surcharge must be between 0% and 500%.");
    }
    const data = {
      filmFees: input.filmFees.slice(0, 20).map((r, i) => ({
        item: text(r.item || `Item ${i + 1}`, 30, "Item"),
        runtime: text(r.runtime, 40, `Row ${i + 1} running time`),
        local: naira(r.local, `Row ${i + 1} local-language fee`),
        english: naira(r.english, `Row ${i + 1} English-language fee`),
        foreign: naira(r.foreign, `Row ${i + 1} foreign fee`),
      })),
      publicExhibitionSurcharge: Math.round(input.publicExhibitionSurcharge * 1000) / 1000,
      fastTrackFee: naira(input.fastTrackFee, "Fast-track fee"),
      onlineClassificationFee: naira(input.onlineClassificationFee, "Online classification fee"),
      trailerFees: input.trailerFees.slice(0, 10).map((t, i) => ({
        label: text(t.label, 80, `Trailer row ${i + 1}`),
        amount: naira(t.amount, `Trailer row ${i + 1} fee`),
      })),
      otherFees: input.otherFees.slice(0, 10).map((o, i) => ({
        label: text(o.label, 80, `Other fee ${i + 1}`),
        value: text(o.value, 200, `Other fee ${i + 1} amount`),
      })),
    };
    if (data.filmFees.length === 0) throw new Error("Add at least one film fee row.");

    const existing = await ctx.db.query("classificationFees").first();
    if (!existing) {
      const id = await ctx.db.insert("classificationFees", data);
      await auditContent(ctx, admin, "create", "classificationFees", { id, label: "Fee schedule" });
      return;
    }
    await ctx.db.replace(existing._id, data);
    await auditContent(
      ctx,
      admin,
      "update",
      "classificationFees",
      { id: existing._id, label: "Fee schedule" },
      diff(forAudit(existing), forAudit(data)),
    );
  },
});
