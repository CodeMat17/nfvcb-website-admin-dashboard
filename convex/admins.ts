import { ConvexError, v } from "convex/values";
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type ActionCtx,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { authComponent, createAuth, MIN_PASSWORD_LENGTH } from "./auth";
import { requireEditor, requireSuperAdmin, requireSuperAdminInAction, resolveAccess } from "./lib/access";
import { audit } from "./lib/audit";

/*
 * Dashboard accounts.
 *
 * Roles: one super admin (the address in the SUPER_ADMIN_EMAIL environment
 * variable) and any number of administrators. The super admin adds
 * administrators; each gets a temporary password, shown once, which expires
 * after 72 hours and must be replaced at first sign-in.
 *
 * First-time setup, from the admin project folder:
 *   npx convex env set SUPER_ADMIN_EMAIL you@example.com
 *   npx convex run admins:bootstrapSuperAdmin '{"name":"Your Name"}'
 * Recovery if the super admin is locked out (also turns off two-factor):
 *   npx convex run admins:resetSuperAdmin '{"disableTwoFactor":true}'
 */

const TEMP_PASSWORD_TTL = 72 * 60 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION = 15 * 60 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normaliseEmail = (email: string) => email.trim().toLowerCase();

/** A readable temporary password: 4 groups of 4, no look-alike characters. */
function generateTempPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]);
  return [0, 4, 8, 12].map((i) => chars.slice(i, i + 4).join("")).join("-");
}

async function byEmail(ctx: QueryCtx, email: string) {
  return await ctx.db
    .query("admins")
    .withIndex("by_email", (q) => q.eq("email", normaliseEmail(email)))
    .unique();
}

/** The fields the dashboard may show about an account. */
function publicFields(a: Doc<"admins">) {
  return {
    _id: a._id,
    name: a.name,
    email: a.email,
    role: a.role,
    status: a.status,
    mustChangePassword: a.mustChangePassword,
    tempPasswordExpiresAt: a.tempPasswordExpiresAt,
    lockedUntil: a.lockedUntil && a.lockedUntil > Date.now() ? a.lockedUntil : undefined,
    lastSignInAt: a.lastSignInAt,
    createdAt: a.createdAt,
    deactivatedAt: a.deactivatedAt,
  };
}

/* --------------------------------------------------------------- Session */

/**
 * The signed-in person and what they still need to do before using the
 * dashboard. `null` when signed out.
 */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return null;
    const admin = await ctx.db
      .query("admins")
      .withIndex("by_authUserId", (q) => q.eq("authUserId", user._id))
      .unique();
    if (!admin) return { state: "noAccount" as const };
    const access = await resolveAccess(ctx);
    const state = access.ok ? ("ready" as const) : access.reason;
    return {
      state,
      admin: publicFields(admin),
      twoFactorEnabled: !!user.twoFactorEnabled,
      tempPasswordExpired:
        admin.mustChangePassword && !!admin.tempPasswordExpiresAt && admin.tempPasswordExpiresAt < Date.now(),
    };
  },
});

/* ------------------------------------------------------ Access (internal) */

export const requireEditorQuery = internalQuery({
  args: {},
  handler: async (ctx) => await requireEditor(ctx),
});

export const requireSuperAdminQuery = internalQuery({
  args: {},
  handler: async (ctx) => await requireSuperAdmin(ctx),
});

/** The signed-in, active account, even if it still has to change its password. */
export const currentActiveAdmin = internalQuery({
  args: {},
  handler: async (ctx) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return null;
    const admin = await ctx.db
      .query("admins")
      .withIndex("by_authUserId", (q) => q.eq("authUserId", user._id))
      .unique();
    return admin && admin.status === "active" ? admin : null;
  },
});

export const getById = internalQuery({
  args: { id: v.id("admins") },
  handler: async (ctx, { id }) => await ctx.db.get(id),
});

export const findByEmail = internalQuery({
  args: { email: v.string() },
  handler: async (ctx, { email }) => await byEmail(ctx, email),
});

export const superAdminExists = internalQuery({
  args: {},
  handler: async (ctx) =>
    (await ctx.db.query("admins").collect()).some((a) => a.role === "superAdmin"),
});

/* ------------------------------------------------- Sign-in bookkeeping */

/** Runs before every password check: refuses locked and deactivated accounts. */
export const signInGate = internalMutation({
  args: { email: v.string(), ip: v.optional(v.string()) },
  handler: async (ctx, { email, ip }) => {
    const admin = await byEmail(ctx, email);
    if (!admin) return { allowed: true as const };
    if (admin.status !== "active") {
      await audit(ctx, admin, {
        category: "auth",
        action: "signInBlocked",
        summary: "Sign-in refused: account is deactivated",
        ip,
      });
      // Same wording as a wrong password, so the form reveals nothing.
      return { allowed: false as const, code: "ACCOUNT_DISABLED", message: "Invalid email or password." };
    }
    if (admin.lockedUntil && admin.lockedUntil > Date.now()) {
      const minutes = Math.ceil((admin.lockedUntil - Date.now()) / 60_000);
      await audit(ctx, admin, {
        category: "auth",
        action: "signInBlocked",
        summary: "Sign-in refused: account is locked",
        ip,
      });
      return {
        allowed: false as const,
        code: "ACCOUNT_LOCKED",
        message: `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
      };
    }
    return { allowed: true as const };
  },
});

export const recordSignInFailure = internalMutation({
  args: { email: v.string(), ip: v.optional(v.string()) },
  handler: async (ctx, { email, ip }) => {
    const admin = await byEmail(ctx, email);
    if (!admin) {
      await audit(ctx, null, {
        category: "auth",
        action: "signInFailed",
        summary: "Failed sign-in for an unknown email address",
        actorEmail: email.slice(0, 200) || undefined,
        ip,
      });
      return;
    }
    const attempts = admin.failedAttempts + 1;
    const lock = attempts >= MAX_FAILED_ATTEMPTS;
    await ctx.db.patch(admin._id, {
      failedAttempts: lock ? 0 : attempts,
      lockedUntil: lock ? Date.now() + LOCK_DURATION : admin.lockedUntil,
    });
    await audit(ctx, admin, {
      category: "auth",
      action: "signInFailed",
      summary: `Failed sign-in (wrong password, attempt ${attempts} of ${MAX_FAILED_ATTEMPTS})`,
      ip,
    });
    if (lock) {
      await audit(ctx, admin, {
        category: "auth",
        action: "locked",
        summary: "Account locked for 15 minutes after 5 failed sign-ins",
        ip,
      });
    }
  },
});

export const recordSignInSuccess = internalMutation({
  args: { email: v.string(), ip: v.optional(v.string()), awaitingSecondFactor: v.boolean() },
  handler: async (ctx, { email, ip, awaitingSecondFactor }) => {
    const admin = await byEmail(ctx, email);
    if (!admin) return;
    await ctx.db.patch(admin._id, {
      failedAttempts: 0,
      lockedUntil: undefined,
      ...(awaitingSecondFactor ? {} : { lastSignInAt: Date.now() }),
    });
    await audit(ctx, admin, {
      category: "auth",
      action: awaitingSecondFactor ? "passwordAccepted" : "signIn",
      summary: awaitingSecondFactor ? "Password accepted; awaiting two-factor code" : "Signed in",
      ip,
    });
  },
});

export const recordSecondFactor = internalMutation({
  args: { authUserId: v.string(), ip: v.optional(v.string()), method: v.string() },
  handler: async (ctx, { authUserId, ip, method }) => {
    const admin = await ctx.db
      .query("admins")
      .withIndex("by_authUserId", (q) => q.eq("authUserId", authUserId))
      .unique();
    if (!admin) return;
    await ctx.db.patch(admin._id, { lastSignInAt: Date.now() });
    await audit(ctx, admin, {
      category: "auth",
      action: "signIn",
      summary: `Signed in (two-factor by ${method})`,
      ip,
    });
  },
});

export const recordSecondFactorFailure = internalMutation({
  args: { ip: v.optional(v.string()) },
  handler: async (ctx, { ip }) => {
    await audit(ctx, null, {
      category: "auth",
      action: "twoFactorFailed",
      summary: "Wrong two-factor code entered",
      ip,
    });
  },
});

/** Called by the client after two-factor is switched on or off; verified against the auth record. */
/** Records turning two-factor on or off, once per real change. */
async function recordTwoFactor(ctx: MutationCtx, admin: Doc<"admins">, enabled: boolean) {
  const last = await ctx.db
    .query("auditLog")
    .withIndex("by_actor_at", (q) => q.eq("actorId", admin._id))
    .order("desc")
    .filter((q) => q.or(q.eq(q.field("action"), "twoFactorEnabled"), q.eq(q.field("action"), "twoFactorDisabled")))
    .first();
  const now = enabled ? "twoFactorEnabled" : "twoFactorDisabled";
  if ((last?.action ?? "twoFactorDisabled") === now) return;
  await audit(ctx, admin, {
    category: "auth",
    action: now,
    summary: enabled ? "Turned on two-factor authentication" : "Turned off two-factor authentication",
  });
}

export const recordTwoFactorChange = internalMutation({
  args: { authUserId: v.string(), enabled: v.boolean() },
  handler: async (ctx, { authUserId, enabled }) => {
    const admin = await ctx.db
      .query("admins")
      .withIndex("by_authUserId", (q) => q.eq("authUserId", authUserId))
      .unique();
    if (admin) await recordTwoFactor(ctx, admin, enabled);
  },
});

/** Called by the dashboard after a two-factor change, in case the hook missed it. */
export const syncTwoFactor = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return;
    const admin = await ctx.db
      .query("admins")
      .withIndex("by_authUserId", (q) => q.eq("authUserId", user._id))
      .unique();
    if (admin) await recordTwoFactor(ctx, admin, !!user.twoFactorEnabled);
  },
});

/* ------------------------------------------------------- Own password */

export const changeOwnPassword = action({
  args: { currentPassword: v.string(), newPassword: v.string() },
  handler: async (ctx, { currentPassword, newPassword }) => {
    const admin = await ctx.runQuery(internal.admins.currentActiveAdmin, {});
    if (!admin) throw new ConvexError("Please sign in.");
    if (admin.mustChangePassword && admin.tempPasswordExpiresAt && admin.tempPasswordExpiresAt < Date.now()) {
      throw new ConvexError("Your temporary password has expired. Ask the super admin for a new one.");
    }
    checkStrength(newPassword, admin);
    if (newPassword === currentPassword) throw new ConvexError("Choose a password different from the current one.");

    const { auth, headers } = await authComponent.getAuth(createAuth, ctx);
    try {
      await auth.api.changePassword({ body: { currentPassword, newPassword }, headers });
    } catch {
      throw new ConvexError("The current password is incorrect.");
    }
    await ctx.runMutation(internal.admins.passwordChanged, { id: admin._id });
  },
});

function checkStrength(password: string, admin: Pick<Doc<"admins">, "email" | "name">) {
  if (password.length < MIN_PASSWORD_LENGTH)
    throw new ConvexError(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
  if (password.length > 128) throw new ConvexError("Use at most 128 characters.");
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  if (kinds < 3) throw new ConvexError("Mix at least three of: lowercase, uppercase, numbers and symbols.");
  const lower = password.toLowerCase();
  const local = admin.email.split("@")[0].toLowerCase();
  if ((local.length >= 4 && lower.includes(local)) || lower.includes("nfvcb"))
    throw new ConvexError("Don't base the password on your email address or the Board's name.");
}

export const passwordChanged = internalMutation({
  args: { id: v.id("admins") },
  handler: async (ctx, { id }) => {
    const admin = await ctx.db.get(id);
    if (!admin) return;
    const wasTemporary = admin.mustChangePassword;
    await ctx.db.patch(id, { mustChangePassword: false, tempPasswordExpiresAt: undefined });
    await audit(ctx, admin, {
      category: "auth",
      action: "passwordChanged",
      summary: wasTemporary ? "Replaced temporary password" : "Changed password",
    });
  },
});

/* ------------------------------------------------ Managing administrators */

export const list = query({
  args: {},
  handler: async (ctx) => {
    await requireSuperAdmin(ctx);
    const rows = await ctx.db.query("admins").collect();
    return rows
      .map(publicFields)
      .sort((a, b) =>
        a.role !== b.role ? (a.role === "superAdmin" ? -1 : 1) : a.status !== b.status ? (a.status === "active" ? -1 : 1) : a.name.localeCompare(b.name),
      );
  },
});

/** Creates a Better Auth user with a credential account and the given password. */
async function createAuthUser(ctx: ActionCtx, email: string, name: string, password: string) {
  const auth = createAuth(ctx);
  const context = await auth.$context;
  const existing = await context.internalAdapter.findUserByEmail(email);
  if (existing) throw new ConvexError("A sign-in account with this email already exists.");
  const user = await context.internalAdapter.createUser(
    { email, name, emailVerified: true },
    { method: "email-password" },
  );
  await context.internalAdapter.linkAccount({
    userId: user.id,
    providerId: "credential",
    accountId: user.id,
    password: await context.password.hash(password),
  });
  return user.id;
}

async function setAuthPassword(ctx: ActionCtx, authUserId: string, password: string) {
  const context = await createAuth(ctx).$context;
  await context.internalAdapter.updatePassword(authUserId, await context.password.hash(password));
  await context.internalAdapter.deleteUserSessions(authUserId);
}

async function endSessions(ctx: ActionCtx, authUserId: string) {
  const context = await createAuth(ctx).$context;
  await context.internalAdapter.deleteUserSessions(authUserId);
}

export const addAdministrator = action({
  args: { name: v.string(), email: v.string() },
  handler: async (ctx, args): Promise<{ tempPassword: string; expiresAt: number }> => {
    const actor = await requireSuperAdminInAction(ctx);
    const name = args.name.replace(/<[^>]*>/g, "").trim().slice(0, 100);
    const email = normaliseEmail(args.email);
    if (!name) throw new ConvexError("Enter the person's name.");
    if (!EMAIL_RE.test(email) || email.length > 200) throw new ConvexError("Enter a valid email address.");
    if (await ctx.runQuery(internal.admins.findByEmail, { email }))
      throw new ConvexError("Someone with this email address already has an account.");

    const tempPassword = generateTempPassword();
    const authUserId = await createAuthUser(ctx, email, name, tempPassword);
    const expiresAt = Date.now() + TEMP_PASSWORD_TTL;
    await ctx.runMutation(internal.admins.insertAccount, {
      authUserId,
      email,
      name,
      role: "administrator",
      tempPasswordExpiresAt: expiresAt,
      createdBy: actor._id,
    });
    return { tempPassword, expiresAt };
  },
});

export const insertAccount = internalMutation({
  args: {
    authUserId: v.string(),
    email: v.string(),
    name: v.string(),
    role: v.union(v.literal("superAdmin"), v.literal("administrator")),
    tempPasswordExpiresAt: v.number(),
    createdBy: v.optional(v.id("admins")),
  },
  handler: async (ctx, args) => {
    const id = await ctx.db.insert("admins", {
      ...args,
      status: "active",
      mustChangePassword: true,
      failedAttempts: 0,
      createdAt: Date.now(),
    });
    const actor = args.createdBy ? await ctx.db.get(args.createdBy) : null;
    await audit(ctx, actor, {
      category: "users",
      action: "adminAdded",
      entity: "admins",
      entityId: id,
      entityLabel: args.name,
      summary:
        args.role === "superAdmin"
          ? `Super admin account set up for ${args.name} (${args.email})`
          : `Added administrator ${args.name} (${args.email})`,
      actorEmail: args.createdBy ? undefined : "setup",
    });
    return id;
  },
});

export const resetPassword = action({
  args: { id: v.id("admins") },
  handler: async (ctx, { id }): Promise<{ tempPassword: string; expiresAt: number }> => {
    const actor = await requireSuperAdminInAction(ctx);
    const target = await ctx.runQuery(internal.admins.getById, { id });
    if (!target) throw new ConvexError("Account not found.");
    if (target.role === "superAdmin") throw new ConvexError("The super admin changes their own password from Account.");
    if (target.status !== "active") throw new ConvexError("Reactivate this account first.");
    const tempPassword = generateTempPassword();
    await setAuthPassword(ctx, target.authUserId, tempPassword);
    const expiresAt = Date.now() + TEMP_PASSWORD_TTL;
    await ctx.runMutation(internal.admins.markTemporaryPassword, { id, expiresAt, actorId: actor._id });
    return { tempPassword, expiresAt };
  },
});

export const markTemporaryPassword = internalMutation({
  args: { id: v.id("admins"), expiresAt: v.number(), actorId: v.optional(v.id("admins")) },
  handler: async (ctx, { id, expiresAt, actorId }) => {
    const target = await ctx.db.get(id);
    if (!target) return;
    await ctx.db.patch(id, {
      mustChangePassword: true,
      tempPasswordExpiresAt: expiresAt,
      failedAttempts: 0,
      lockedUntil: undefined,
    });
    const actor = actorId ? await ctx.db.get(actorId) : null;
    await audit(ctx, actor, {
      category: "users",
      action: "passwordReset",
      entity: "admins",
      entityId: id,
      entityLabel: target.name,
      summary: `Issued a new temporary password for ${target.name}`,
      actorEmail: actorId ? undefined : "command line",
    });
  },
});

export const setStatus = action({
  args: { id: v.id("admins"), status: v.union(v.literal("active"), v.literal("deactivated")) },
  handler: async (ctx, { id, status }) => {
    const actor = await requireSuperAdminInAction(ctx);
    const target = await ctx.runQuery(internal.admins.getById, { id });
    if (!target) throw new ConvexError("Account not found.");
    if (target.role === "superAdmin") throw new ConvexError("The super admin account can't be deactivated.");
    if (target.status === status) return;
    await ctx.runMutation(internal.admins.applyStatus, { id, status, actorId: actor._id });
    if (status === "deactivated") await endSessions(ctx, target.authUserId);
  },
});

export const applyStatus = internalMutation({
  args: { id: v.id("admins"), status: v.union(v.literal("active"), v.literal("deactivated")), actorId: v.id("admins") },
  handler: async (ctx, { id, status, actorId }) => {
    const target = await ctx.db.get(id);
    if (!target) return;
    await ctx.db.patch(id, {
      status,
      deactivatedAt: status === "deactivated" ? Date.now() : undefined,
      failedAttempts: 0,
      lockedUntil: undefined,
    });
    await audit(ctx, await ctx.db.get(actorId), {
      category: "users",
      action: status === "deactivated" ? "adminDeactivated" : "adminReactivated",
      entity: "admins",
      entityId: id,
      entityLabel: target.name,
      summary: `${status === "deactivated" ? "Deactivated" : "Reactivated"} administrator ${target.name}`,
    });
  },
});

export const unlock = mutation({
  args: { id: v.id("admins") },
  handler: async (ctx, { id }) => {
    const actor = await requireSuperAdmin(ctx);
    const target = await ctx.db.get(id);
    if (!target) throw new ConvexError("Account not found.");
    await ctx.db.patch(id, { failedAttempts: 0, lockedUntil: undefined });
    await audit(ctx, actor, {
      category: "users",
      action: "adminUnlocked",
      entity: "admins",
      entityId: id,
      entityLabel: target.name,
      summary: `Unlocked ${target.name}'s account`,
    });
  },
});

/* ----------------------------------------------------- Command-line setup */

export const bootstrapSuperAdmin = internalAction({
  args: { name: v.string() },
  handler: async (ctx, { name }): Promise<string> => {
    const email = normaliseEmail(process.env.SUPER_ADMIN_EMAIL ?? "");
    if (!EMAIL_RE.test(email)) throw new Error("Set SUPER_ADMIN_EMAIL on the Convex deployment first.");
    if (await ctx.runQuery(internal.admins.superAdminExists, {})) throw new Error("A super admin already exists.");
    const tempPassword = generateTempPassword();
    const authUserId = await createAuthUser(ctx, email, name.trim() || "Super Admin", tempPassword);
    await ctx.runMutation(internal.admins.insertAccount, {
      authUserId,
      email,
      name: name.trim() || "Super Admin",
      role: "superAdmin",
      tempPasswordExpiresAt: Date.now() + TEMP_PASSWORD_TTL,
    });
    return `Super admin created for ${email}. Temporary password (valid 72 hours): ${tempPassword}`;
  },
});

/** Recovery: a new temporary password for the super admin, optionally turning off two-factor. */
export const resetSuperAdmin = internalAction({
  args: { disableTwoFactor: v.optional(v.boolean()) },
  handler: async (ctx, { disableTwoFactor }): Promise<string> => {
    const email = normaliseEmail(process.env.SUPER_ADMIN_EMAIL ?? "");
    const admin = await ctx.runQuery(internal.admins.findByEmail, { email });
    if (!admin || admin.role !== "superAdmin") throw new Error("No super admin account for SUPER_ADMIN_EMAIL.");
    const tempPassword = generateTempPassword();
    await setAuthPassword(ctx, admin.authUserId, tempPassword);
    if (disableTwoFactor) {
      const context = await createAuth(ctx).$context;
      await context.internalAdapter.updateUser(admin.authUserId, { twoFactorEnabled: false });
      await context.adapter.deleteMany({
        model: "twoFactor",
        where: [{ field: "userId", value: admin.authUserId }],
      });
    }
    const expiresAt = Date.now() + TEMP_PASSWORD_TTL;
    await ctx.runMutation(internal.admins.markTemporaryPassword, { id: admin._id, expiresAt });
    return `New temporary password for ${email} (valid 72 hours): ${tempPassword}`;
  },
});

