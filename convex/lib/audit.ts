import type { MutationCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";

/*
 * The audit trail: one append-only row per sign-in, account change and
 * content change. Only the super admin can read it (convex/audit.ts), and
 * nothing edits or deletes it.
 */

export type AuditCategory = "auth" | "users" | "content";

export type Change = { field: string; before?: string; after?: string };

/** Content types as they read in the trail. */
export const ENTITY_LABELS = {
  news: "News",
  approvedMovies: "Approved movies",
  approvedMovieItems: "Approved film",
  nfvcbPicks: "NFVCB Pick",
  events: "Event",
  eventPeople: "Event guest",
  eventSessions: "Event session",
  eventSponsors: "Event sponsor",
  eventUpdates: "Event update",
  managementStaff: "Management staff",
  leadership: "Leadership",
  executiveDirector: "Executive Director",
  admins: "Administrator",
  associations: "Association",
  zones: "Zonal office",
  verificationEmails: "Verification emails",
  faqGroups: "FAQ section",
  faqItems: "FAQ",
  licenceCategories: "Licence category",
  licences: "Licence",
  classificationFees: "Classification fees",
  forms: "Form",
  serviceCharter: "Service charter",
  actionPlan: "Action plan",
  policy: "Policy page",
  about: "About page",
  enforcement: "Law enforcement page",
  departments: "Departments",
  classificationGuide: "Classification guidance",
  contact: "Contact details",
  paymentGuide: "Payment guide",
} as const;

export type Entity = keyof typeof ENTITY_LABELS;

const TEXT_LIMIT = 600;

/** Fields that are bookkeeping, not content. */
const IGNORED = new Set(["_id", "_creationTime", "order", "movieCount", "ratingCounts"]);
const isMediaField = (field: string) => /PublicId$|ImageId$|^imageId$/.test(field);

const stripHtml = (value: string) =>
  value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

function show(value: unknown): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "string") {
    const text = stripHtml(value);
    return text.length > TEXT_LIMIT ? `${text.slice(0, TEXT_LIMIT)}…` : text;
  }
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    // Short lists of text (emails, addresses) are worth showing in full.
    if (value.every((x) => typeof x === "string" || typeof x === "number")) {
      const joined = value.join("; ");
      return joined.length > TEXT_LIMIT ? `${joined.slice(0, TEXT_LIMIT)}…` : joined || undefined;
    }
    return `${value.length} item${value.length === 1 ? "" : "s"}`;
  }
  return "(details)";
}

/**
 * Field-by-field differences between two versions of a record. Text keeps
 * its before and after values; lists and objects record only that they changed.
 */
export function diff(before: Record<string, unknown> | null, after: Record<string, unknown> | null): Change[] {
  const fields = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  const changes: Change[] = [];
  for (const field of fields) {
    if (IGNORED.has(field)) continue;
    const a = before?.[field];
    const b = after?.[field];
    if (JSON.stringify(a) === JSON.stringify(b)) continue;
    if (isMediaField(field)) {
      changes.push({ field: field.replace(/PublicId$|Id$/, ""), after: b ? "replaced" : "removed" });
      continue;
    }
    if (field.endsWith("Url") && /image|cover|banner|poster|logo/i.test(field)) continue; // reported via the PublicId field
    const entry: Change = { field };
    const shownBefore = show(a);
    const shownAfter = show(b);
    if (shownBefore !== undefined) entry.before = shownBefore;
    if (shownAfter !== undefined) entry.after = shownAfter;
    changes.push(entry);
  }
  return changes;
}

export type AuditEntry = {
  category: AuditCategory;
  action: string;
  summary: string;
  entity?: Entity;
  entityId?: string;
  entityLabel?: string;
  changes?: Change[];
  ip?: string;
};

/** Appends an entry. `actor` is null for events with no signed-in person (failed sign-ins). */
export async function audit(
  ctx: MutationCtx,
  actor: Pick<Doc<"admins">, "_id" | "name" | "email"> | null,
  entry: AuditEntry & { actorEmail?: string },
) {
  const { actorEmail, ...rest } = entry;
  await ctx.db.insert("auditLog", {
    at: Date.now(),
    actorId: actor?._id,
    actorName: actor?.name ?? "Unknown",
    actorEmail: actor?.email ?? actorEmail,
    ...rest,
    changes: rest.changes && rest.changes.length > 0 ? rest.changes : undefined,
  });
}

/** Shorthand for content changes. */
export async function auditContent(
  ctx: MutationCtx,
  actor: Doc<"admins">,
  action: "create" | "update" | "publish" | "unpublish" | "delete" | "reorder" | "import",
  entity: Entity,
  record: { id?: string; label: string },
  changes?: Change[],
) {
  const verbs = {
    create: "Created",
    update: "Edited",
    publish: "Published",
    unpublish: "Unpublished",
    delete: "Deleted",
    reorder: "Reordered",
    import: "Imported",
  } as const;
  if (action === "update" && changes && changes.length === 0) return; // nothing changed
  await audit(ctx, actor, {
    category: "content",
    action,
    entity,
    entityId: record.id,
    entityLabel: record.label,
    summary: `${verbs[action]} ${ENTITY_LABELS[entity].toLowerCase()} “${record.label}”`,
    changes,
  });
}
