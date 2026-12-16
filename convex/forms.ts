import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { requireEditor, requireSuperAdmin } from "./lib/access";
import { auditContent, diff } from "./lib/audit";
import { nextOrder, swapWith, text } from "./lib/fields";
import { notifySite } from "./lib/site";

/*
 * Downloadable forms (PDFs). New uploads go to Convex file storage; forms
 * carried over from the old site keep pointing at their file in nfvcb2/public.
 * Public shape matches `formGroups` in nfvcb2/lib/data/licensing.ts, plus the
 * file size when it is known.
 */

const MAX_BYTES = 15 * 1024 * 1024;

async function fileUrl(ctx: QueryCtx, f: Doc<"forms">) {
  if (f.file) return await ctx.storage.getUrl(f.file);
  return f.path ?? null;
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("forms").withIndex("by_order").take(200);
    const groups: { category: string; forms: { title: string; file: string; size?: number }[] }[] = [];
    for (const f of rows) {
      if (!f.published) continue;
      const file = await fileUrl(ctx, f);
      if (!file) continue;
      let group = groups.find((g) => g.category === f.category);
      if (!group) groups.push((group = { category: f.category, forms: [] }));
      group.forms.push({ title: f.title, file, ...(f.size ? { size: f.size } : {}) });
    }
    return groups;
  },
});

export const listAll = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    const rows = await ctx.db.query("forms").withIndex("by_order").take(200);
    return await Promise.all(rows.map(async (f) => ({ ...f, url: await fileUrl(ctx, f) })));
  },
});

/** A one-time URL the dashboard uploads a PDF to. */
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

/** Checks an uploaded file is a PDF of sensible size; deletes it if not. */
async function checkUpload(ctx: MutationCtx, id: Id<"_storage">) {
  const meta = await ctx.db.system.get(id);
  if (!meta) throw new ConvexError("The upload didn't arrive. Try again.");
  if (meta.contentType !== "application/pdf" || meta.size > MAX_BYTES) {
    await ctx.storage.delete(id);
    throw new ConvexError(meta.size > MAX_BYTES ? "PDFs must be under 15 MB." : "Only PDF files can be uploaded.");
  }
  return meta.size;
}

export const save = mutation({
  args: {
    id: v.optional(v.id("forms")),
    category: v.string(),
    title: v.string(),
    published: v.boolean(),
    // A newly uploaded file; omit to keep the current one.
    file: v.optional(v.id("_storage")),
  },
  handler: async (ctx, { id, file, published, ...input }) => {
    await notifySite(ctx, "forms");
    const admin = await requireEditor(ctx);
    const category = text(input.category, 60, "Category");
    const title = text(input.title, 200, "Title");
    const size = file ? await checkUpload(ctx, file) : undefined;

    if (!id) {
      if (!file) throw new ConvexError("Upload the PDF.");
      const all = await ctx.db.query("forms").collect();
      // New forms go at the end of their category, or the end of the list.
      const inCategory = all.filter((f) => f.category === category);
      const order = inCategory.length ? Math.max(...inCategory.map((f) => f.order)) + 0.5 : nextOrder(all);
      const newId = await ctx.db.insert("forms", { category, title, published, file, size, order });
      await auditContent(ctx, admin, "create", "forms", { id: newId, label: title });
      return newId;
    }
    const before = await ctx.db.get(id);
    if (!before) throw new Error("Form not found.");
    await ctx.db.patch(id, {
      category,
      title,
      published,
      ...(file ? { file, size, path: undefined } : {}),
    });
    if (file && before.file) await ctx.storage.delete(before.file);
    if (before.published !== published) {
      await auditContent(ctx, admin, published ? "publish" : "unpublish", "forms", { id, label: title });
    }
    const changes = diff({ category: before.category, title: before.title }, { category, title });
    if (file) changes.push({ field: "file", after: "replaced" });
    await auditContent(ctx, admin, "update", "forms", { id, label: title }, changes);
    return id;
  },
});

export const setPublished = mutation({
  args: { id: v.id("forms"), published: v.boolean() },
  handler: async (ctx, { id, published }) => {
    await notifySite(ctx, "forms");
    const admin = await requireEditor(ctx);
    const row = await ctx.db.get(id);
    if (!row || row.published === published) return;
    await ctx.db.patch(id, { published });
    await auditContent(ctx, admin, published ? "publish" : "unpublish", "forms", { id, label: row.title });
  },
});

export const move = mutation({
  args: { id: v.id("forms"), direction: v.union(v.literal("up"), v.literal("down")) },
  handler: async (ctx, { id, direction }) => {
    await notifySite(ctx, "forms");
    await requireEditor(ctx);
    const row = await ctx.db.get(id);
    if (!row) return;
    const all = await ctx.db.query("forms").withIndex("by_order").collect();
    const siblings = all.filter((f) => f.category === row.category);
    const swap = swapWith(siblings, id, direction);
    if (swap) for (const s of swap) await ctx.db.patch(s.id as Id<"forms">, { order: s.order });
  },
});

/** Moves a whole category up or down the page. */
export const moveCategory = mutation({
  args: { category: v.string(), direction: v.union(v.literal("up"), v.literal("down")) },
  handler: async (ctx, { category, direction }) => {
    await notifySite(ctx, "forms");
    await requireEditor(ctx);
    const all = await ctx.db.query("forms").withIndex("by_order").collect();
    const cats: string[] = [];
    for (const f of all) if (!cats.includes(f.category)) cats.push(f.category);
    const i = cats.indexOf(category);
    const j = direction === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= cats.length) return;
    [cats[i], cats[j]] = [cats[j]!, cats[i]!];
    // Renumber everything: categories in their new order, forms keeping theirs.
    let n = 0;
    for (const c of cats) for (const f of all.filter((x) => x.category === c)) await ctx.db.patch(f._id, { order: n++ });
  },
});

export const remove = mutation({
  args: { id: v.id("forms") },
  handler: async (ctx, { id }) => {
    await notifySite(ctx, "forms");
    const admin = await requireSuperAdmin(ctx);
    const row = await ctx.db.get(id);
    if (!row) return;
    if (row.file) await ctx.storage.delete(row.file);
    await ctx.db.delete(id);
    await auditContent(ctx, admin, "delete", "forms", { id, label: row.title });
  },
});
