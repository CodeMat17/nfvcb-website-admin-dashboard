import { ConvexError } from "convex/values";
import type { ActionCtx, MutationCtx, QueryCtx } from "../_generated/server";
import { internal } from "../_generated/api";
import type { Doc } from "../_generated/dataModel";
import { authComponent } from "../auth";

/*
 * Who may do what. Every dashboard query, mutation and action starts with one
 * of these checks; public-site queries do not.
 *
 *  - requireEditor:     any active administrator (or the super admin) who
 *                       has replaced their temporary password.
 *  - requireSuperAdmin: the super admin only (deleting content, managing
 *                       administrators, reading the audit trail).
 */

export type Admin = Doc<"admins">;

export type Access =
  | { ok: true; admin: Admin }
  | { ok: false; reason: "signedOut" | "noAccount" | "deactivated" | "passwordChange" };

/** The signed-in person's account and what stands between them and the dashboard. */
export async function resolveAccess(ctx: QueryCtx | MutationCtx): Promise<Access> {
  const user = await authComponent.safeGetAuthUser(ctx);
  if (!user) return { ok: false, reason: "signedOut" };
  const admin = await ctx.db
    .query("admins")
    .withIndex("by_authUserId", (q) => q.eq("authUserId", user._id))
    .unique();
  if (!admin) return { ok: false, reason: "noAccount" };
  if (admin.status !== "active") return { ok: false, reason: "deactivated" };
  if (admin.mustChangePassword) return { ok: false, reason: "passwordChange" };
  return { ok: true, admin };
}

const messages: Record<Exclude<Access, { ok: true }>["reason"], string> = {
  signedOut: "Please sign in.",
  noAccount: "This account has no dashboard access.",
  deactivated: "This account has been deactivated.",
  passwordChange: "Set a new password before continuing.",
};

export async function requireEditor(ctx: QueryCtx | MutationCtx): Promise<Admin> {
  const access = await resolveAccess(ctx);
  if (!access.ok) throw new ConvexError(messages[access.reason]);
  return access.admin;
}

export async function requireSuperAdmin(ctx: QueryCtx | MutationCtx): Promise<Admin> {
  const admin = await requireEditor(ctx);
  if (admin.role !== "superAdmin") throw new ConvexError("Only the super admin can do this.");
  return admin;
}

/** Same checks from an action, which has no database access of its own. */
export async function requireEditorInAction(ctx: ActionCtx): Promise<Admin> {
  return await ctx.runQuery(internal.admins.requireEditorQuery, {});
}

export async function requireSuperAdminInAction(ctx: ActionCtx): Promise<Admin> {
  return await ctx.runQuery(internal.admins.requireSuperAdminQuery, {});
}
