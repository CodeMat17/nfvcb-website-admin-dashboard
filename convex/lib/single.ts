import { ConvexError } from "convex/values";
import type { WithoutSystemFields } from "convex/server";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { auditContent, diff } from "./audit";
import { textList } from "./fields";

/*
 * Pages whose content is one document, edited and saved as a whole
 * (service charter, policy, action plan, about, law enforcement).
 */

export type SingleTable =
  | "serviceCharter"
  | "actionPlan"
  | "policy"
  | "about"
  | "enforcement"
  | "departments"
  | "classificationGuide"
  | "contact"
  | "paymentGuide";

/** The document without Convex's _id and _creationTime, as the public site reads it. */
export async function readSingle<T extends SingleTable>(ctx: QueryCtx, table: T) {
  const doc = await ctx.db.query(table).first();
  if (!doc) return null;
  const { _id, _creationTime, ...rest } = doc;
  void _id;
  void _creationTime;
  return rest as WithoutSystemFields<Doc<T>>;
}

/**
 * Replaces the document (or creates it) and records what changed. `forAudit`
 * turns a version into readable fields, so nested lists show their text.
 */
export async function saveSingle<T extends SingleTable>(
  ctx: MutationCtx,
  admin: Doc<"admins">,
  table: T,
  data: WithoutSystemFields<Doc<T>>,
  forAudit: (d: WithoutSystemFields<Doc<T>>) => Record<string, unknown>,
) {
  const existing = await ctx.db.query(table).first();
  const label = "Page content";
  if (!existing) {
    const id = await ctx.db.insert(table, data as never);
    await auditContent(ctx, admin, "create", table, { id, label });
    return;
  }
  await ctx.db.replace(existing._id, data as never);
  await auditContent(
    ctx,
    admin,
    "update",
    table,
    { id: existing._id, label },
    diff(forAudit(existing as unknown as WithoutSystemFields<Doc<T>>), forAudit(data)),
  );
}

/** A list of one-line values that must keep at least one entry. */
export function requiredList(values: string[], max: number, limit: number, label: string): string[] {
  const list = textList(values, max, limit);
  if (list.length === 0) throw new ConvexError(`${label}: add at least one entry.`);
  return list;
}
