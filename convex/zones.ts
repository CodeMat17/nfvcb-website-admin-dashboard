import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireEditor, requireSuperAdmin } from "./lib/access";
import { auditContent, diff } from "./lib/audit";
import { email, nextOrder, optionalText, slugify, swapWith, text } from "./lib/fields";
import { notifySite } from "./lib/site";

/*
 * Zonal offices and their state centres, plus the verification email
 * addresses. Public shapes match nfvcb2/lib/data/zones.ts.
 */

export const list = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("zones").withIndex("by_order").take(50);
    return rows.map((z) => ({ id: z.key, zone: z.zone, location: z.location, offices: z.offices }));
  },
});

export const verificationEmails = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("verificationEmails").withIndex("by_order").take(50);
    return rows.map((r) => ({ office: r.office, email: r.email }));
  },
});

export const listAll = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    const [zones, emails] = await Promise.all([
      ctx.db.query("zones").withIndex("by_order").take(50),
      ctx.db.query("verificationEmails").withIndex("by_order").take(50),
    ]);
    return { zones, emails };
  },
});

const office = v.object({
  name: v.string(),
  officer: v.optional(v.string()),
  phone: v.optional(v.string()),
  address: v.string(),
});

export const saveZone = mutation({
  args: {
    id: v.optional(v.id("zones")),
    zone: v.string(),
    location: v.string(),
    offices: v.array(office),
  },
  handler: async (ctx, { id, ...input }) => {
    await notifySite(ctx, "zones");
    const admin = await requireEditor(ctx);
    const data = {
      zone: text(input.zone, 100, "Zone name"),
      location: text(input.location, 100, "Location"),
      offices: input.offices.slice(0, 30).map((o, i) => ({
        name: text(o.name, 100, `Office ${i + 1} name`),
        officer: optionalText(o.officer, 100),
        phone: optionalText(o.phone, 40),
        address: text(o.address, 300, `Office ${i + 1} address`),
      })),
    };
    if (data.offices.length === 0) throw new Error("Add at least one office.");

    if (!id) {
      const all = await ctx.db.query("zones").collect();
      let key = slugify(data.zone) || "zone";
      while (all.some((z) => z.key === key)) key = `${key}-2`;
      const newId = await ctx.db.insert("zones", { ...data, key, order: nextOrder(all) });
      await auditContent(ctx, admin, "create", "zones", { id: newId, label: data.zone });
      return newId;
    }
    const before = await ctx.db.get(id);
    if (!before) throw new Error("Zone not found.");
    await ctx.db.patch(id, data);
    const changes = diff(
      { zone: before.zone, location: before.location, offices: before.offices.map(officeLine) },
      { zone: data.zone, location: data.location, offices: data.offices.map(officeLine) },
    );
    await auditContent(ctx, admin, "update", "zones", { id, label: data.zone }, changes);
    return id;
  },
});

/** One office as a line of text, so the audit trail can show what changed. */
const officeLine = (o: { name: string; officer?: string; phone?: string; address: string }) =>
  [o.name, o.officer, o.phone, o.address].filter(Boolean).join(", ");

export const moveZone = mutation({
  args: { id: v.id("zones"), direction: v.union(v.literal("up"), v.literal("down")) },
  handler: async (ctx, { id, direction }) => {
    await notifySite(ctx, "zones");
    await requireEditor(ctx);
    const all = await ctx.db.query("zones").withIndex("by_order").collect();
    const swap = swapWith(all, id, direction);
    if (!swap) return;
    for (const s of swap) await ctx.db.patch(s.id as typeof id, { order: s.order });
  },
});

export const removeZone = mutation({
  args: { id: v.id("zones") },
  handler: async (ctx, { id }) => {
    await notifySite(ctx, "zones");
    const admin = await requireSuperAdmin(ctx);
    const row = await ctx.db.get(id);
    if (!row) return;
    await ctx.db.delete(id);
    await auditContent(ctx, admin, "delete", "zones", { id, label: row.zone });
  },
});

/** Replaces the whole verification email list (it is short and edited as one table). */
export const saveVerificationEmails = mutation({
  args: { rows: v.array(v.object({ office: v.string(), email: v.string() })) },
  handler: async (ctx, { rows }) => {
    await notifySite(ctx, "zones");
    const admin = await requireEditor(ctx);
    const clean = rows.slice(0, 40).map((r, i) => ({
      office: text(r.office, 80, `Row ${i + 1} office`),
      email: email(r.email),
      order: i,
    }));
    const existing = await ctx.db.query("verificationEmails").withIndex("by_order").collect();
    const line = (r: { office: string; email: string }) => `${r.office}: ${r.email}`;
    const changes = diff({ list: existing.map(line) }, { list: clean.map(line) });
    if (changes.length === 0) return;
    for (const r of existing) await ctx.db.delete(r._id);
    for (const r of clean) await ctx.db.insert("verificationEmails", r);
    await auditContent(ctx, admin, "update", "verificationEmails", { label: "Verification emails" }, changes);
  },
});
