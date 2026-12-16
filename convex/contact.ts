import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireEditor } from "./lib/access";
import { CONTACT_ROLES, type ContactRole } from "./lib/contactRoles";
import { email, link, optionalText, text } from "./lib/fields";
import { readSingle, saveSingle } from "./lib/single";
import { notifySite } from "./lib/site";

/*
 * The head office address, the email desks and the published service
 * standards. Every page that shows any of them reads them from here.
 */

export const get = query({
  args: {},
  handler: async (ctx) => await readSingle(ctx, "contact"),
});

export const getForEditor = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    return await readSingle(ctx, "contact");
  },
});

const roleValidator = v.union(v.literal("general"), v.literal("complaints"), v.literal("licensing"));

export const save = mutation({
  args: {
    addressLine: v.string(),
    city: v.string(),
    region: v.string(),
    mapQuery: v.string(),
    desks: v.array(
      v.object({
        task: v.string(),
        desk: v.string(),
        email: v.string(),
        body: v.string(),
        moreLabel: v.optional(v.string()),
        moreHref: v.optional(v.string()),
        role: v.optional(roleValidator),
        inFooter: v.boolean(),
      })
    ),
    standards: v.array(
      v.object({ value: v.string(), unit: v.string(), label: v.string(), onServices: v.boolean(), onCharter: v.boolean() })
    ),
  },
  handler: async (ctx, input) => {
    await notifySite(ctx, "contact");
    const admin = await requireEditor(ctx);

    const roles = new Set<ContactRole>();
    const desks = input.desks.slice(0, 20).map((d, i) => {
      const desk = text(d.desk, 80, `Desk ${i + 1} name`);
      const moreLabel = optionalText(d.moreLabel, 60);
      const moreHref = link(d.moreHref, `${desk} link`);
      if (Boolean(moreLabel) !== Boolean(moreHref)) {
        throw new ConvexError(`${desk}: give the link both a label and an address, or leave both empty.`);
      }
      if (d.role) {
        if (roles.has(d.role)) throw new ConvexError(`Only one desk can be the ${CONTACT_ROLES[d.role].toLowerCase()}.`);
        roles.add(d.role);
      }
      return {
        task: text(d.task, 100, `${desk}: what the visitor wants to do`),
        desk,
        email: email(d.email),
        body: text(d.body, 300, `${desk}: description`),
        ...(moreLabel && moreHref ? { moreLabel, moreHref } : {}),
        ...(d.role ? { role: d.role } : {}),
        inFooter: d.inFooter,
      };
    });
    for (const role of ["general", "complaints"] as const) {
      if (!roles.has(role)) throw new ConvexError(`Mark one desk as the ${CONTACT_ROLES[role].toLowerCase()}.`);
    }

    const standards = input.standards.slice(0, 12).map((s, i) => ({
      value: text(s.value, 10, `Standard ${i + 1} figure`),
      unit: text(s.unit, 30, `Standard ${i + 1} unit`),
      label: text(s.label, 200, `Standard ${i + 1} description`),
      onServices: s.onServices,
      onCharter: s.onCharter,
    }));

    const data = {
      addressLine: text(input.addressLine, 160, "Address"),
      city: text(input.city, 60, "City"),
      region: text(input.region, 60, "State"),
      mapQuery: text(input.mapQuery, 160, "Map search"),
      desks,
      standards,
    };
    await saveSingle(ctx, admin, "contact", data, (d) => ({
      "Head office": `${d.addressLine}, ${d.city} ${d.region}`,
      "Map search": d.mapQuery,
      "Email desks": d.desks.map(
        (x) => `${x.desk}: ${x.email}${x.role ? ` (${CONTACT_ROLES[x.role].toLowerCase()})` : ""}${x.inFooter ? " [footer]" : ""}`,
      ),
      "Service standards": d.standards.map(
        (s) =>
          `${s.value} ${s.unit} ${s.label}${s.onServices ? " [Services]" : ""}${s.onCharter ? " [Charter]" : ""}`,
      ),
    }));
  },
});
