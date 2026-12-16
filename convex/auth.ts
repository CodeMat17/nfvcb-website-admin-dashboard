import { createClient, type GenericCtx } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { isRunMutationCtx } from "@convex-dev/better-auth/utils";
import { betterAuth } from "better-auth/minimal";
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api";
import { getSessionCookie } from "better-auth/cookies";
import { twoFactor } from "better-auth/plugins/two-factor";
import { components, internal } from "./_generated/api";
import type { DataModel } from "./_generated/dataModel";
import authConfig from "./auth.config";

/*
 * Authentication for the NFVCB admin dashboard.
 *
 * - Email and password only. There is no sign-up: accounts are created by the
 *   super admin (convex/admins.ts), each with a temporary password.
 * - Users and sessions live in the Better Auth component's tables; each
 *   person's role and status live in our `admins` table.
 * - Sessions end after 8 hours without activity.
 * - After 5 failed sign-ins an account is locked for 15 minutes.
 */

export const authComponent = createClient<DataModel>(components.betterAuth);

export const SESSION_IDLE_SECONDS = 60 * 60 * 8;
export const MIN_PASSWORD_LENGTH = 12;

const SIGN_IN_PATH = "/sign-in/email";
const VERIFY_TOTP_PATH = "/two-factor/verify-totp";
const VERIFY_BACKUP_PATH = "/two-factor/verify-backup-code";

const normaliseEmail = (value: unknown) => (typeof value === "string" ? value.trim().toLowerCase() : "");

/** The client's IP as Better Auth's proxy forwards it, for the audit trail. */
const clientIp = (headers: Headers | undefined) =>
  headers?.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined;

export const createAuth = (ctx: GenericCtx<DataModel>) =>
  betterAuth({
    appName: "NFVCB Admin",
    baseURL: process.env.SITE_URL,
    database: authComponent.adapter(ctx),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      requireEmailVerification: false,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      maxPasswordLength: 128,
    },
    session: {
      // A session lasts 8 hours and is extended while it is in use, so it
      // ends after 8 hours without activity.
      expiresIn: SESSION_IDLE_SECONDS,
      updateAge: 60 * 15,
    },
    hooks: {
      before: createAuthMiddleware(async (c) => {
        if (c.path !== SIGN_IN_PATH || !isRunMutationCtx(ctx)) return;
        const email = normaliseEmail(c.body?.email);
        const gate = await ctx.runMutation(internal.admins.signInGate, { email, ip: clientIp(c.headers) });
        if (gate.allowed) return;
        throw new APIError("FORBIDDEN", { message: gate.message, code: gate.code });
      }),
      after: createAuthMiddleware(async (c) => {
        if (!isRunMutationCtx(ctx)) return;
        const ip = clientIp(c.headers);
        if (c.path === SIGN_IN_PATH) {
          const email = normaliseEmail(c.body?.email);
          const returned = c.context.returned;
          // Our own gate's refusal (locked or deactivated) is already recorded.
          if (isAPIError(returned)) {
            if (returned.body?.code === "ACCOUNT_LOCKED" || returned.body?.code === "ACCOUNT_DISABLED") return;
            await ctx.runMutation(internal.admins.recordSignInFailure, { email, ip });
            return;
          }
          // The two-factor plugin swaps the response for { twoFactorRedirect }
          // after this hook runs, so ask the user record instead.
          const user = c.context.newSession?.user as { twoFactorEnabled?: boolean | null } | undefined;
          const awaitingSecondFactor =
            !!user?.twoFactorEnabled ||
            (!!returned && typeof returned === "object" && "twoFactorRedirect" in returned);
          await ctx.runMutation(internal.admins.recordSignInSuccess, {
            email,
            ip,
            awaitingSecondFactor,
          });
          return;
        }
        if (c.path === VERIFY_TOTP_PATH || c.path === VERIFY_BACKUP_PATH) {
          const userId = c.context.newSession?.user.id;
          // A signed-in person confirming a new authenticator (turning
          // two-factor on) also lands here; that is not a sign-in.
          if (userId && c.path === VERIFY_TOTP_PATH && c.headers && getSessionCookie(c.headers)) {
            await ctx.runMutation(internal.admins.recordTwoFactorChange, { authUserId: userId, enabled: true });
          } else if (userId) {
            await ctx.runMutation(internal.admins.recordSecondFactor, {
              authUserId: userId,
              ip,
              method: c.path === VERIFY_TOTP_PATH ? "authenticator" : "backup code",
            });
          } else if (isAPIError(c.context.returned)) {
            await ctx.runMutation(internal.admins.recordSecondFactorFailure, { ip });
          }
        }
      }),
    },
    plugins: [twoFactor({ issuer: "NFVCB Admin" }), convex({ authConfig })],
  });
