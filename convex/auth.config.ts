import type { AuthConfig } from "convex/server";
import { getAuthConfigProvider } from "@convex-dev/better-auth/auth-config";

// Convex trusts JWTs issued by the Better Auth instance in convex/auth.ts.
export default {
  providers: [getAuthConfigProvider()],
} satisfies AuthConfig;
