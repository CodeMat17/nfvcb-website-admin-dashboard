"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useConvexAuth, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { authClient } from "@/lib/auth-client";
import { AuthFrame } from "@/components/admin/auth-frame";
import { AdminProvider } from "@/components/admin/admin-context";
import { ChangePasswordForm } from "@/components/admin/account-forms";
import { Button, Loading } from "@/components/admin/kit";
import { Shell } from "@/components/admin/shell";

function SignOutButton({ label = "Sign out" }: { label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="secondary"
      busy={busy}
      onClick={async () => {
        setBusy(true);
        await authClient.signOut();
        router.replace("/sign-in");
        router.refresh();
      }}
    >
      {label}
    </Button>
  );
}

/**
 * Everything under /dashboard. Convex decides who gets in: the screens before
 * the dashboard (new password, two-factor) follow the `admins.me` state, and
 * every query and mutation checks the same rules on the server.
 */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { isLoading, isAuthenticated } = useConvexAuth();
  const me = useQuery(api.admins.me, isAuthenticated ? {} : "skip");

  const signedOut = (!isLoading && !isAuthenticated) || me === null;
  useEffect(() => {
    if (signedOut) router.replace("/sign-in");
  }, [signedOut, router]);

  if (isLoading || signedOut || me === undefined) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Loading />
      </div>
    );
  }

  switch (me.state) {
    case "noAccount":
    case "signedOut":
      return (
        <AuthFrame title="No dashboard access" lead="This sign-in has no administrator account. Ask the super admin to add you.">
          <SignOutButton />
        </AuthFrame>
      );
    case "deactivated":
      return (
        <AuthFrame title="Account deactivated" lead="Your administrator account has been deactivated. Contact the super admin if you think this is a mistake.">
          <SignOutButton />
        </AuthFrame>
      );
    case "passwordChange":
      if (me.tempPasswordExpired) {
        return (
          <AuthFrame
            title="Your temporary password has expired"
            lead="Temporary passwords last 72 hours. Ask the super admin to issue you a new one, then sign in with it."
          >
            <SignOutButton />
          </AuthFrame>
        );
      }
      return (
        <AuthFrame
          step="Account setup"
          title="Choose your own password"
          lead={`Welcome, ${me.admin.name.split(" ")[0]}. You signed in with a temporary password; replace it with one only you know.`}
          footer={<SignOutButton label="Sign out and do this later" />}
        >
          <ChangePasswordForm temporary />
        </AuthFrame>
      );
    case "ready":
      return (
        <AdminProvider value={me.admin}>
          <Shell>{children}</Shell>
        </AdminProvider>
      );
  }
}
