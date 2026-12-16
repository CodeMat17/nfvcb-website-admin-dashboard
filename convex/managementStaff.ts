import { v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { deleteProfileImage, mediaFields } from "./lib/media";
import { notifySite } from "./lib/site";
import { requireEditor, requireSuperAdmin } from "./lib/access";
import { auditContent, diff } from "./lib/audit";

const MAX_NAME = 150;
const MAX_DESIGNATION = 200;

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

async function sortedStaff(ctx: QueryCtx) {
    const staff = await ctx.db.query("managementStaff").take(500);
    // Most senior first (seniority 1 before 2…). Unranked staff fall to the
    // bottom, with newest added first as a tiebreaker.
    staff.sort((a, b) => {
      const sa = a.seniority ?? Number.MAX_SAFE_INTEGER;
      const sb = b.seniority ?? Number.MAX_SAFE_INTEGER;
      if (sa !== sb) return sa - sb;
      return b.order - a.order;
    });
    return await Promise.all(
      staff.map(async (s) => ({
        ...s,
        imageUrl: s.imageUrl ?? (s.imageId ? await ctx.storage.getUrl(s.imageId) : null),
      }))
    );
}

// Public site: published staff only.
export const list = query({
  args: {},
  handler: async (ctx) => (await sortedStaff(ctx)).filter((s) => s.published !== false),
});

// Dashboard: everyone, published or not.
export const listAll = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    return await sortedStaff(ctx);
  },
});

export const getById = query({
  args: { id: v.id("managementStaff") },
  handler: async (ctx, args) => {
    await requireEditor(ctx);
    const staff = await ctx.db.get(args.id);
    if (!staff) return null;
    return {
      ...staff,
      imageUrl: staff.imageUrl ?? (staff.imageId ? await ctx.storage.getUrl(staff.imageId) : null),
    };
  },
});

export const create = mutation({
  args: {
    published: v.optional(v.boolean()),
    name: v.string(),
    designation: v.string(),
    // Cloudinary public ID from an upload signed by cloudinary.signUpload.
    imagePublicId: v.optional(v.string()),
    order: v.number(),
    seniority: v.number(),
  },
  handler: async (ctx, args) => {
    await notifySite(ctx, "managementStaff");
    const admin = await requireEditor(ctx);

    const name = sanitizeField(args.name, MAX_NAME, "Name");
    const designation = sanitizeField(args.designation, MAX_DESIGNATION, "Designation");
    const seniority = sanitizeSeniority(args.seniority);

    const image = args.imagePublicId ? mediaFields(args.imagePublicId, "staff") : undefined;

    const id = await ctx.db.insert("managementStaff", {
      published: args.published ?? true,
      name,
      designation,
      imageUrl: image?.url,
      imagePublicId: image?.publicId,
      order: args.order,
      seniority,
    });
    const created = (await ctx.db.get(id))!;
    await auditContent(ctx, admin, "create", "managementStaff", { id, label: created.name });
    return id;
  },
});

export const update = mutation({
  args: {
    id: v.id("managementStaff"),
    published: v.optional(v.boolean()),
    name: v.optional(v.string()),
    designation: v.optional(v.string()),
    // Cloudinary public ID from an upload signed by cloudinary.signUpload.
    imagePublicId: v.optional(v.string()),
    order: v.optional(v.number()),
    seniority: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await notifySite(ctx, "managementStaff");
    const admin = await requireEditor(ctx);

    const { id, ...fields } = args;
    const existing = await ctx.db.get(id);
    if (!existing) throw new Error("Staff member not found.");

    const patch: Record<string, unknown> = {};
    if (fields.published !== undefined) patch.published = fields.published;

    if (fields.name !== undefined)
      patch.name = sanitizeField(fields.name, MAX_NAME, "Name");
    if (fields.designation !== undefined)
      patch.designation = sanitizeField(fields.designation, MAX_DESIGNATION, "Designation");
    if (fields.order !== undefined)
      patch.order = fields.order;
    if (fields.seniority !== undefined)
      patch.seniority = sanitizeSeniority(fields.seniority);

    if (fields.imagePublicId !== undefined) {
      const image = mediaFields(fields.imagePublicId, "staff");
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
  args: { id: v.id("managementStaff") },
  handler: async (ctx, args) => {
    await notifySite(ctx, "managementStaff");
    const admin = await requireSuperAdmin(ctx);

    const existing = await ctx.db.get(args.id);
    if (!existing) throw new Error("Staff member not found.");
    await deleteProfileImage(ctx, existing);
    await ctx.db.delete(args.id);
    await auditContent(ctx, admin, "delete", "managementStaff", { id: args.id, label: existing.name });
  },
});

/** Shows or hides a record on the public site. */
export const setPublished = mutation({
  args: { id: v.id("managementStaff"), published: v.boolean() },
  handler: async (ctx, { id, published }) => {
    await notifySite(ctx, "managementStaff");
    const admin = await requireEditor(ctx);
    const existing = await ctx.db.get(id);
    if (!existing) throw new Error("Not found.");
    if ((existing.published ?? true) === published) return;
    await ctx.db.patch(id, { published });
    await auditContent(ctx, admin, published ? "publish" : "unpublish", "managementStaff", { id, label: existing.name });
  },
});

async function auditUpdate(
  ctx: MutationCtx,
  admin: Doc<"admins">,
  before: Doc<"managementStaff">,
  after: Doc<"managementStaff">,
) {
  const { published: was, ...b } = before;
  const { published: now, ...a } = after;
  const record = { id: after._id, label: after.name };
  await auditContent(ctx, admin, "update", "managementStaff", record, diff(b, a));
  if ((was ?? true) !== (now ?? true))
    await auditContent(ctx, admin, now ?? true ? "publish" : "unpublish", "managementStaff", record);
}
