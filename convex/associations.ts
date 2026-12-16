import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { requireEditor, requireSuperAdmin } from "./lib/access";
import { auditContent, diff } from "./lib/audit";
import { email, optionalText, text, textList, url } from "./lib/fields";
import { notifySite } from "./lib/site";

/** The shape nfvcb2 uses (lib/data/associations.ts). */
function toPublic(a: Doc<"associations">) {
  return {
    acronym: a.acronym,
    name: a.name,
    location: a.location,
    president: { role: a.presidentRole, name: a.presidentName },
    secretary: { role: a.secretaryRole, name: a.secretaryName },
    addresses: a.addresses,
    emails: a.emails,
    ...(a.phones.length ? { phones: a.phones } : {}),
    ...(a.website ? { website: a.website } : {}),
  };
}

// Public site: published associations, A–Z by acronym.
export const list = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("associations").withIndex("by_acronym").take(500);
    return rows.filter((a) => a.published).map(toPublic);
  },
});

export const listAll = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    return await ctx.db.query("associations").withIndex("by_acronym").take(500);
  },
});

const fields = {
  acronym: v.string(),
  name: v.string(),
  location: v.string(),
  presidentRole: v.string(),
  presidentName: v.string(),
  secretaryRole: v.string(),
  secretaryName: v.string(),
  addresses: v.array(v.string()),
  emails: v.array(v.string()),
  phones: v.array(v.string()),
  website: v.optional(v.string()),
  published: v.boolean(),
};

export const save = mutation({
  args: { id: v.optional(v.id("associations")), ...fields },
  handler: async (ctx, { id, ...input }) => {
    await notifySite(ctx, "associations");
    const admin = await requireEditor(ctx);
    const data = {
      acronym: text(input.acronym, 20, "Acronym").toUpperCase(),
      name: text(input.name, 200, "Full name"),
      location: text(input.location, 60, "Location"),
      presidentRole: text(input.presidentRole, 80, "Leader's title"),
      presidentName: text(input.presidentName, 120, "Leader's name"),
      secretaryRole: text(input.secretaryRole, 80, "Secretary's title"),
      secretaryName: text(input.secretaryName, 120, "Secretary's name"),
      addresses: textList(input.addresses, 300, 5),
      emails: textList(input.emails, 200, 6).map(email),
      phones: textList(input.phones, 40, 6),
      website: url(optionalText(input.website, 200)),
      published: input.published,
    };
    if (data.addresses.length === 0) throw new Error("Add at least one address.");

    const clash = await ctx.db
      .query("associations")
      .withIndex("by_acronym", (q) => q.eq("acronym", data.acronym))
      .first();
    if (clash && clash._id !== id) throw new Error(`${data.acronym} is already listed.`);

    if (!id) {
      const newId = await ctx.db.insert("associations", data);
      await auditContent(ctx, admin, "create", "associations", { id: newId, label: data.acronym });
      return newId;
    }
    const before = await ctx.db.get(id);
    if (!before) throw new Error("Association not found.");
    await ctx.db.replace(id, data);
    const after = (await ctx.db.get(id))!;
    if (before.published !== after.published) {
      await auditContent(ctx, admin, after.published ? "publish" : "unpublish", "associations", { id, label: after.acronym });
    }
    const { published: _a, ...b } = before;
    const { published: _b, ...c } = after;
    await auditContent(ctx, admin, "update", "associations", { id, label: after.acronym }, diff(b, c));
    return id;
  },
});

export const setPublished = mutation({
  args: { id: v.id("associations"), published: v.boolean() },
  handler: async (ctx, { id, published }) => {
    await notifySite(ctx, "associations");
    const admin = await requireEditor(ctx);
    const row = await ctx.db.get(id);
    if (!row) throw new Error("Association not found.");
    if (row.published === published) return;
    await ctx.db.patch(id, { published });
    await auditContent(ctx, admin, published ? "publish" : "unpublish", "associations", { id, label: row.acronym });
  },
});

export const remove = mutation({
  args: { id: v.id("associations") },
  handler: async (ctx, { id }) => {
    await notifySite(ctx, "associations");
    const admin = await requireSuperAdmin(ctx);
    const row = await ctx.db.get(id);
    if (!row) return;
    await ctx.db.delete(id);
    await auditContent(ctx, admin, "delete", "associations", { id, label: row.acronym });
  },
});
