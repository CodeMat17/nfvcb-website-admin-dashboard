import { v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { query } from "./_generated/server";
import { requireSuperAdmin } from "./lib/access";

/** The audit trail, newest first. Super admin only; filters by category or person. */
export const list = query({
  args: {
    paginationOpts: paginationOptsValidator,
    category: v.optional(v.union(v.literal("auth"), v.literal("users"), v.literal("content"))),
    actorId: v.optional(v.id("admins")),
    /** Only entries at or after this time (ms). */
    since: v.optional(v.number()),
  },
  handler: async (ctx, { paginationOpts, category, actorId, since }) => {
    await requireSuperAdmin(ctx);
    const from = since ?? 0;
    const base = actorId
      ? ctx.db.query("auditLog").withIndex("by_actor_at", (q) => q.eq("actorId", actorId).gte("at", from))
      : category
        ? ctx.db.query("auditLog").withIndex("by_category_at", (q) => q.eq("category", category).gte("at", from))
        : ctx.db.query("auditLog").withIndex("by_at", (q) => q.gte("at", from));
    // A person and a category together: index by person, filter the category.
    const filtered = actorId && category ? base.filter((q) => q.eq(q.field("category"), category)) : base;
    return await filtered.order("desc").paginate(paginationOpts);
  },
});

/** The most recent entries, for the dashboard home. */
export const recent = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, { limit }) => {
    await requireSuperAdmin(ctx);
    return await ctx.db
      .query("auditLog")
      .withIndex("by_category_at", (q) => q.eq("category", "content"))
      .order("desc")
      .take(Math.min(Math.max(limit ?? 8, 1), 50));
  },
});
