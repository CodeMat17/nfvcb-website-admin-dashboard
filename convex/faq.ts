import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireEditor, requireSuperAdmin } from "./lib/access";
import { auditContent, diff } from "./lib/audit";
import { longText, nextOrder, slugify, swapWith, text } from "./lib/fields";
import { notifySite } from "./lib/site";

/* FAQ sections and their questions. Public shape matches nfvcb2/lib/data/faq.ts. */

export const list = query({
  args: {},
  handler: async (ctx) => {
    const groups = await ctx.db.query("faqGroups").withIndex("by_order").take(50);
    const out = [];
    for (const g of groups) {
      const items = await ctx.db
        .query("faqItems")
        .withIndex("by_group_order", (q) => q.eq("groupId", g._id))
        .take(200);
      const live = items.filter((i) => i.published).map((i) => ({ q: i.q, a: i.a }));
      if (live.length) out.push({ id: g.key, title: g.title, items: live });
    }
    return out;
  },
});

export const listAll = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    const groups = await ctx.db.query("faqGroups").withIndex("by_order").take(50);
    return await Promise.all(
      groups.map(async (g) => ({
        ...g,
        items: await ctx.db
          .query("faqItems")
          .withIndex("by_group_order", (q) => q.eq("groupId", g._id))
          .take(200),
      })),
    );
  },
});

/* ------------------------------------------------------------- Sections */

export const saveGroup = mutation({
  args: { id: v.optional(v.id("faqGroups")), title: v.string() },
  handler: async (ctx, { id, title: raw }) => {
    await notifySite(ctx, "faq");
    const admin = await requireEditor(ctx);
    const title = text(raw, 100, "Section title");
    if (!id) {
      const all = await ctx.db.query("faqGroups").collect();
      let key = slugify(title) || "section";
      while (all.some((g) => g.key === key)) key = `${key}-2`;
      const newId = await ctx.db.insert("faqGroups", { key, title, order: nextOrder(all) });
      await auditContent(ctx, admin, "create", "faqGroups", { id: newId, label: title });
      return newId;
    }
    const before = await ctx.db.get(id);
    if (!before) throw new Error("Section not found.");
    await ctx.db.patch(id, { title });
    await auditContent(ctx, admin, "update", "faqGroups", { id, label: title }, diff({ title: before.title }, { title }));
    return id;
  },
});

export const moveGroup = mutation({
  args: { id: v.id("faqGroups"), direction: v.union(v.literal("up"), v.literal("down")) },
  handler: async (ctx, { id, direction }) => {
    await notifySite(ctx, "faq");
    await requireEditor(ctx);
    const all = await ctx.db.query("faqGroups").withIndex("by_order").collect();
    const swap = swapWith(all, id, direction);
    if (swap) for (const s of swap) await ctx.db.patch(s.id as Id<"faqGroups">, { order: s.order });
  },
});

export const removeGroup = mutation({
  args: { id: v.id("faqGroups") },
  handler: async (ctx, { id }) => {
    await notifySite(ctx, "faq");
    const admin = await requireSuperAdmin(ctx);
    const group = await ctx.db.get(id);
    if (!group) return;
    const items = await ctx.db
      .query("faqItems")
      .withIndex("by_group_order", (q) => q.eq("groupId", id))
      .collect();
    for (const i of items) await ctx.db.delete(i._id);
    await ctx.db.delete(id);
    await auditContent(ctx, admin, "delete", "faqGroups", {
      id,
      label: `${group.title}${items.length ? ` (with ${items.length} questions)` : ""}`,
    });
  },
});

/* ------------------------------------------------------------ Questions */

export const saveItem = mutation({
  args: {
    id: v.optional(v.id("faqItems")),
    groupId: v.id("faqGroups"),
    q: v.string(),
    a: v.string(),
    published: v.boolean(),
  },
  handler: async (ctx, { id, groupId, published, ...input }) => {
    await notifySite(ctx, "faq");
    const admin = await requireEditor(ctx);
    if (!(await ctx.db.get(groupId))) throw new Error("Section not found.");
    const q = text(input.q, 300, "Question");
    const a = longText(input.a, 4000, "Answer");

    if (!id) {
      const siblings = await ctx.db
        .query("faqItems")
        .withIndex("by_group_order", (x) => x.eq("groupId", groupId))
        .collect();
      const newId = await ctx.db.insert("faqItems", { groupId, q, a, published, order: nextOrder(siblings) });
      await auditContent(ctx, admin, "create", "faqItems", { id: newId, label: q });
      return newId;
    }
    const before = await ctx.db.get(id);
    if (!before) throw new Error("Question not found.");
    const patch: { q: string; a: string; published: boolean; groupId: Id<"faqGroups">; order?: number } = {
      q,
      a,
      published,
      groupId,
    };
    // Moved to another section: put it last there.
    if (before.groupId !== groupId) {
      const siblings = await ctx.db
        .query("faqItems")
        .withIndex("by_group_order", (x) => x.eq("groupId", groupId))
        .collect();
      patch.order = nextOrder(siblings);
    }
    await ctx.db.patch(id, patch);
    if (before.published !== published) {
      await auditContent(ctx, admin, published ? "publish" : "unpublish", "faqItems", { id, label: q });
    }
    const [fromGroup, toGroup] = await Promise.all([ctx.db.get(before.groupId), ctx.db.get(groupId)]);
    await auditContent(
      ctx,
      admin,
      "update",
      "faqItems",
      { id, label: q },
      diff(
        { question: before.q, answer: before.a, section: fromGroup?.title },
        { question: q, answer: a, section: toGroup?.title },
      ),
    );
    return id;
  },
});

export const setItemPublished = mutation({
  args: { id: v.id("faqItems"), published: v.boolean() },
  handler: async (ctx, { id, published }) => {
    await notifySite(ctx, "faq");
    const admin = await requireEditor(ctx);
    const row = await ctx.db.get(id);
    if (!row || row.published === published) return;
    await ctx.db.patch(id, { published });
    await auditContent(ctx, admin, published ? "publish" : "unpublish", "faqItems", { id, label: row.q });
  },
});

export const moveItem = mutation({
  args: { id: v.id("faqItems"), direction: v.union(v.literal("up"), v.literal("down")) },
  handler: async (ctx, { id, direction }) => {
    await notifySite(ctx, "faq");
    await requireEditor(ctx);
    const row = await ctx.db.get(id);
    if (!row) return;
    const siblings = await ctx.db
      .query("faqItems")
      .withIndex("by_group_order", (q) => q.eq("groupId", row.groupId))
      .collect();
    const swap = swapWith(siblings, id, direction);
    if (swap) for (const s of swap) await ctx.db.patch(s.id as Id<"faqItems">, { order: s.order });
  },
});

export const removeItem = mutation({
  args: { id: v.id("faqItems") },
  handler: async (ctx, { id }) => {
    await notifySite(ctx, "faq");
    const admin = await requireSuperAdmin(ctx);
    const row = await ctx.db.get(id);
    if (!row) return;
    await ctx.db.delete(id);
    await auditContent(ctx, admin, "delete", "faqItems", { id, label: row.q });
  },
});
