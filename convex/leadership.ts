import { v } from "convex/values";
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { deleteProfileImage, mediaFields } from "./lib/media";
import { notifySite } from "./lib/site";
import { requireEditor, requireSuperAdmin } from "./lib/access";
import { auditContent, diff } from "./lib/audit";

const MAX_NAME = 150;
const MAX_ROLE = 200;
const MAX_OFFICE = 200;

function sanitizeField(value: string, maxLen: number, label: string): string {
  const clean = value
    .replace(/<[^>]*>/g, "")
    .replace(/&[a-z]+;/gi, " ")
    .trim()
    .slice(0, maxLen);
  if (!clean) throw new Error(`${label} is required.`);
  return clean;
}

function sanitizeSeniority(value: number): number {
  if (!Number.isFinite(value) || !Number.isInteger(value) || value < 1) {
    throw new Error("Seniority must be a whole number of 1 or greater.");
  }
  return value;
}

async function allLeaders(ctx: QueryCtx) {
  const leaders = await ctx.db.query("leadership").withIndex("by_seniority").take(100);
  return await Promise.all(
    leaders.map(async (l) => ({
      ...l,
      imageUrl: l.imageUrl ?? (l.imageId ? await ctx.storage.getUrl(l.imageId) : null),
    }))
  );
}

// Public site: published leaders only.
export const list = query({
  args: {},
  handler: async (ctx) => (await allLeaders(ctx)).filter((l) => l.published !== false),
});

// Dashboard: every leader, published or not.
export const listAll = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    return await allLeaders(ctx);
  },
});

export const create = mutation({
  args: {
    published: v.optional(v.boolean()),
    name: v.string(),
    role: v.string(),
    office: v.string(),
    // Cloudinary public ID from an upload signed by cloudinary.signUpload.
    imagePublicId: v.optional(v.string()),
    order: v.number(),
    seniority: v.number(),
  },
  handler: async (ctx, args) => {
    await notifySite(ctx, "leadership");
    const admin = await requireEditor(ctx);

    const image = args.imagePublicId
      ? mediaFields(args.imagePublicId, "leadership")
      : undefined;

    const id = await ctx.db.insert("leadership", {
      published: args.published ?? true,
      name: sanitizeField(args.name, MAX_NAME, "Name"),
      role: sanitizeField(args.role, MAX_ROLE, "Role"),
      office: sanitizeField(args.office, MAX_OFFICE, "Office"),
      imageUrl: image?.url,
      imagePublicId: image?.publicId,
      order: args.order,
      seniority: sanitizeSeniority(args.seniority),
    });
    const created = (await ctx.db.get(id))!;
    await auditContent(ctx, admin, "create", "leadership", { id, label: created.name });
    return id;
  },
});

export const update = mutation({
  args: {
    id: v.id("leadership"),
    published: v.optional(v.boolean()),
    name: v.optional(v.string()),
    role: v.optional(v.string()),
    office: v.optional(v.string()),
    // Cloudinary public ID from an upload signed by cloudinary.signUpload.
    imagePublicId: v.optional(v.string()),
    seniority: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await notifySite(ctx, "leadership");
    const admin = await requireEditor(ctx);

    const { id, ...fields } = args;
    const existing = await ctx.db.get(id);
    if (!existing) throw new Error("Leader not found.");

    const patch: Record<string, unknown> = {};
    if (fields.published !== undefined) patch.published = fields.published;

    if (fields.name !== undefined) patch.name = sanitizeField(fields.name, MAX_NAME, "Name");
    if (fields.role !== undefined) patch.role = sanitizeField(fields.role, MAX_ROLE, "Role");
    if (fields.office !== undefined)
      patch.office = sanitizeField(fields.office, MAX_OFFICE, "Office");
    if (fields.seniority !== undefined) patch.seniority = sanitizeSeniority(fields.seniority);

    if (fields.imagePublicId !== undefined) {
      const image = mediaFields(fields.imagePublicId, "leadership");
      if (image.publicId !== existing.imagePublicId) await deleteProfileImage(ctx, existing);
      patch.imageUrl = image.url;
      patch.imagePublicId = image.publicId;
      patch.imageId = undefined;
    }

    await ctx.db.patch(id, patch);
    await auditUpdate(ctx, admin, existing, (await ctx.db.get(id))!);
  },
});

export const remove = mutation({
  args: { id: v.id("leadership") },
  handler: async (ctx, args) => {
    await notifySite(ctx, "leadership");
    const admin = await requireSuperAdmin(ctx);

    const existing = await ctx.db.get(args.id);
    if (!existing) throw new Error("Leader not found.");
    await deleteProfileImage(ctx, existing);
    await ctx.db.delete(args.id);
    await auditContent(ctx, admin, "delete", "leadership", { id: args.id, label: existing.name });
  },
});

/**
 * One-off: fills the table with the content the public site used to hardcode.
 * Run with `npx convex run leadership:seed`. Does nothing if rows already exist.
 */
export const seed = internalMutation({
  args: {},
  handler: async (ctx) => {
    await notifySite(ctx, "leadership");
    if (await ctx.db.query("leadership").first()) return "leadership already has rows; skipped.";

    const rows = [
      {
        name: "President of the Federal Republic of Nigeria",
        role: "President & Commander-in-Chief",
        office: "Federal Republic of Nigeria",
      },
      {
        name: "Vice President of the Federal Republic of Nigeria",
        role: "Vice President",
        office: "Federal Republic of Nigeria",
      },
      {
        name: "Honourable Minister",
        role: "Minister of Art, Culture, Tourism and the Creative Economy",
        office: "Supervising Ministry",
      },
    ];
    const now = Date.now();
    for (const [i, row] of rows.entries()) {
      await ctx.db.insert("leadership", { ...row, order: now + i, seniority: i + 1 });
    }
    return `Inserted ${rows.length} leaders.`;
  },
});

/** Shows or hides a record on the public site. */
export const setPublished = mutation({
  args: { id: v.id("leadership"), published: v.boolean() },
  handler: async (ctx, { id, published }) => {
    await notifySite(ctx, "leadership");
    const admin = await requireEditor(ctx);
    const existing = await ctx.db.get(id);
    if (!existing) throw new Error("Not found.");
    if ((existing.published ?? true) === published) return;
    await ctx.db.patch(id, { published });
    await auditContent(ctx, admin, published ? "publish" : "unpublish", "leadership", { id, label: existing.name });
  },
});

async function auditUpdate(
  ctx: MutationCtx,
  admin: Doc<"admins">,
  before: Doc<"leadership">,
  after: Doc<"leadership">,
) {
  const { published: was, ...b } = before;
  const { published: now, ...a } = after;
  const record = { id: after._id, label: after.name };
  await auditContent(ctx, admin, "update", "leadership", record, diff(b, a));
  if ((was ?? true) !== (now ?? true))
    await auditContent(ctx, admin, now ?? true ? "publish" : "unpublish", "leadership", record);
}
