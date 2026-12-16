import { createAuthClient } from "better-auth/react";
import { twoFactorClient } from "better-auth/client/plugins";
import { convexClient } from "@convex-dev/better-auth/client/plugins";

/**
 * Browser side of Better Auth. Requests go to this app's /api/auth route,
 * which forwards them to the Convex deployment.
 */
export const authClient = createAuthClient({
  plugins: [convexClient(), twoFactorClient()],
});

/** Better Auth errors come back as { message, code }; fall back to a plain sentence. */
export function authErrorMessage(error: { message?: string; code?: string } | null | undefined, fallback = "Something went wrong. Try again.") {
  return error?.message || fallback;
}
