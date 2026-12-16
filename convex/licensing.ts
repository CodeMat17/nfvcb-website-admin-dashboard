import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { requireEditor, requireSuperAdmin } from "./lib/access";
import { auditContent, diff } from "./lib/audit";
import { naira, nextOrder, optionalText, slugify, swapWith, text } from "./lib/fields";
import { notifySite } from "./lib/site";

/* Licence categories and their fees. Public shape matches nfvcb2/lib/data/licensing.ts. */

export const categories = query({
  args: {},
  handler: async (ctx) => {
    const cats = await ctx.db.query("licenceCategories").withIndex("by_order").take(50);
    const out = [];
    for (const c of cats) {
      const licences = await ctx.db
        .query("licences")
        .withIndex("by_category_order", (q) => q.eq("categoryId", c._id))
        .take(100);
      if (!licences.length) continue;
      out.push({
        id: c.key,
        title: c.title,
        blurb: c.blurb,
        licences: licences.map((l) => ({
          name: l.name,
          desc: l.desc,
          amount: l.amount,
          ...(l.unit ? { unit: l.unit } : {}),
          meta: l.meta,
        })),
      });
    }
    return out;
  },
});

export const listAll = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    const cats = await ctx.db.query("licenceCategories").withIndex("by_order").take(50);
    return await Promise.all(
      cats.map(async (c) => ({
        ...c,
        licences: await ctx.db
          .query("licences")
          .withIndex("by_category_order", (q) => q.eq("categoryId", c._id))
          .take(100),
      })),
    );
  },
});

/* ----------------------------------------------------------- Categories */

export const saveCategory = mutation({
  args: { id: v.optional(v.id("licenceCategories")), title: v.string(), blurb: v.string() },
  handler: async (ctx, { id, ...input }) => {
    await notifySite(ctx, "licensing");
    const admin = await requireEditor(ctx);
    const title = text(input.title, 100, "Category name");
    const blurb = text(input.blurb, 400, "Description");
    if (!id) {
      const all = await ctx.db.query("licenceCategories").collect();
      let key = slugify(title) || "licences";
      while (all.some((c) => c.key === key)) key = `${key}-2`;
      const newId = await ctx.db.insert("licenceCategories", { key, title, blurb, order: nextOrder(all) });
      await auditContent(ctx, admin, "create", "licenceCategories", { id: newId, label: title });
      return newId;
    }
    const before = await ctx.db.get(id);
    if (!before) throw new Error("Category not found.");
    await ctx.db.patch(id, { title, blurb });
    await auditContent(
      ctx,
      admin,
      "update",
      "licenceCategories",
      { id, label: title },
      diff({ title: before.title, description: before.blurb }, { title, description: blurb }),
    );
    return id;
  },
});

export const moveCategory = mutation({
  args: { id: v.id("licenceCategories"), direction: v.union(v.literal("up"), v.literal("down")) },
  handler: async (ctx, { id, direction }) => {
    await notifySite(ctx, "licensing");
    await requireEditor(ctx);
    const all = await ctx.db.query("licenceCategories").withIndex("by_order").collect();
    const swap = swapWith(all, id, direction);
    if (swap) for (const s of swap) await ctx.db.patch(s.id as Id<"licenceCategories">, { order: s.order });
  },
});

export const removeCategory = mutation({
  args: { id: v.id("licenceCategories") },
  handler: async (ctx, { id }) => {
    await notifySite(ctx, "licensing");
    const admin = await requireSuperAdmin(ctx);
    const cat = await ctx.db.get(id);
    if (!cat) return;
    const licences = await ctx.db
      .query("licences")
      .withIndex("by_category_order", (q) => q.eq("categoryId", id))
      .collect();
    for (const l of licences) await ctx.db.delete(l._id);
    await ctx.db.delete(id);
    await auditContent(ctx, admin, "delete", "licenceCategories", {
      id,
      label: `${cat.title}${licences.length ? ` (with ${licences.length} licences)` : ""}`,
    });
  },
});

/* ------------------------------------------------------------- Licences */

const metaLine = (m: { label: string; value: string }) => `${m.label}: ${m.value}`;
const forAudit = (l: Pick<Doc<"licences">, "name" | "desc" | "amount" | "unit" | "meta">) => ({
  name: l.name,
  description: l.desc,
  fee: `₦${l.amount.toLocaleString("en-NG")}${l.unit ? ` ${l.unit}` : ""}`,
  details: l.meta.map(metaLine),
});

export const saveLicence = mutation({
  args: {
    id: v.optional(v.id("licences")),
    categoryId: v.id("licenceCategories"),
    name: v.string(),
    desc: v.string(),
    amount: v.number(),
    unit: v.optional(v.string()),
    meta: v.array(v.object({ label: v.string(), value: v.string() })),
  },
  handler: async (ctx, { id, categoryId, ...input }) => {
    await notifySite(ctx, "licensing");
    const admin = await requireEditor(ctx);
    if (!(await ctx.db.get(categoryId))) throw new Error("Category not found.");
    const data = {
      name: text(input.name, 120, "Licence name"),
      desc: text(input.desc, 500, "Description"),
      amount: naira(input.amount, "Fee"),
      unit: optionalText(input.unit, 40),
      meta: input.meta
        .filter((m) => m.label.trim() || m.value.trim())
        .slice(0, 8)
        .map((m, i) => ({ label: text(m.label, 60, `Detail ${i + 1} label`), value: text(m.value, 120, `Detail ${i + 1} value`) })),
    };

    if (!id) {
      const siblings = await ctx.db
        .query("licences")
        .withIndex("by_category_order", (q) => q.eq("categoryId", categoryId))
        .collect();
      const newId = await ctx.db.insert("licences", { ...data, categoryId, order: nextOrder(siblings) });
      await auditContent(ctx, admin, "create", "licences", { id: newId, label: data.name });
      return newId;
    }
    const before = await ctx.db.get(id);
    if (!before) throw new Error("Licence not found.");
    const patch: Partial<Doc<"licences">> = { ...data, categoryId };
    if (before.categoryId !== categoryId) {
      const siblings = await ctx.db
        .query("licences")
        .withIndex("by_category_order", (q) => q.eq("categoryId", categoryId))
        .collect();
      patch.order = nextOrder(siblings);
    }
    await ctx.db.patch(id, patch);
    await auditContent(ctx, admin, "update", "licences", { id, label: data.name }, diff(forAudit(before), forAudit(data)));
    return id;
  },
});

export const moveLicence = mutation({
  args: { id: v.id("licences"), direction: v.union(v.literal("up"), v.literal("down")) },
  handler: async (ctx, { id, direction }) => {
    await notifySite(ctx, "licensing");
    await requireEditor(ctx);
    const row = await ctx.db.get(id);
    if (!row) return;
    const siblings = await ctx.db
      .query("licences")
      .withIndex("by_category_order", (q) => q.eq("categoryId", row.categoryId))
      .collect();
    const swap = swapWith(siblings, id, direction);
    if (swap) for (const s of swap) await ctx.db.patch(s.id as Id<"licences">, { order: s.order });
  },
});

export const removeLicence = mutation({
  args: { id: v.id("licences") },
  handler: async (ctx, { id }) => {
    await notifySite(ctx, "licensing");
    const admin = await requireSuperAdmin(ctx);
    const row = await ctx.db.get(id);
    if (!row) return;
    await ctx.db.delete(id);
    await auditContent(ctx, admin, "delete", "licences", { id, label: row.name });
  },
});
