"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { useAdmin } from "@/components/admin/admin-context";
import { BackupCodes, ChangePasswordForm, TwoFactorSetup } from "@/components/admin/account-forms";
import { Button, Field, Notice, PageHeader, Pill, Section, fieldClass, formatDateTime } from "@/components/admin/kit";

function PasswordAction({
  label,
  run,
  danger,
}: {
  label: string;
  run: (password: string) => Promise<string | null>;
  danger?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open)
    return (
      <Button variant={danger ? "danger" : "secondary"} onClick={() => setOpen(true)}>
        {label}
      </Button>
    );

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const err = await run(password);
    setBusy(false);
    if (err) setError(err);
    else {
      setOpen(false);
      setPassword("");
    }
  }

  return (
    <form onSubmit={submit} className="grid max-w-md gap-4">
      {error && <Notice tone="danger">{error}</Notice>}
      <Field label="Confirm with your password" htmlFor={`pw-${label}`}>
        <input
          id={`pw-${label}`}
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={fieldClass}
        />
      </Field>
      <div className="flex gap-2">
        <Button type="submit" variant={danger ? "danger" : "primary"} busy={busy}>
          {label}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export default function AccountPage() {
  const admin = useAdmin();
  const me = useQuery(api.admins.me);
  const sync = useMutation(api.admins.syncTwoFactor);
  const [enabling, setEnabling] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);
  const twoFactorOn = !!me && "twoFactorEnabled" in me && me.twoFactorEnabled;

  return (
    <div>
      <PageHeader label="Account" title={admin.name} lead={admin.email} />

      <div className="divide-y divide-border">
        <Section title="Role" description="What this account can do.">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <Pill tone="live">{admin.isSuperAdmin ? "Super admin" : "Administrator"}</Pill>
            <span className="text-muted-foreground">
              {admin.isSuperAdmin
                ? "Everything, including deleting content, managing administrators and reading the audit trail."
                : "Create, edit, publish and hide content. Deleting is reserved for the super admin."}
            </span>
          </div>
          {admin.lastSignInAt && (
            <p className="mt-3 text-sm text-muted-foreground">Last sign-in {formatDateTime(admin.lastSignInAt)}</p>
          )}
        </Section>

        <Section
          title="Password"
          description="At least 12 characters. You'll stay signed in on this device; other sessions keep working until they expire."
        >
          <ChangePasswordForm />
        </Section>

        <Section
          title="Two-factor authentication"
          description="Optional, and recommended: sign-in asks for a code from your phone as well as your password."
        >
          {codes && (
            <div className="mb-6 grid gap-3">
              <Notice tone="success">New backup codes. Your old codes no longer work. Save these now.</Notice>
              <BackupCodes codes={codes} />
            </div>
          )}
          {twoFactorOn ? (
            <div className="grid gap-5">
              <p className="flex items-center gap-2 text-sm">
                <Pill tone="live">On</Pill>
                <span className="text-muted-foreground">Sign-in asks for a code from your authenticator app.</span>
              </p>
              <div className="flex flex-wrap items-start gap-3">
                <PasswordAction
                  label="Make new backup codes"
                  run={async (password) => {
                    const { data, error } = await authClient.twoFactor.generateBackupCodes({ password });
                    if (error || !data) return authErrorMessage(error, "That password is incorrect.");
                    setCodes(data.backupCodes);
                    return null;
                  }}
                />
                <PasswordAction
                  label="Turn off two-factor"
                  danger
                  run={async (password) => {
                    const { error } = await authClient.twoFactor.disable({ password });
                    if (error) return authErrorMessage(error, "That password is incorrect.");
                    setCodes(null);
                    await sync({}).catch(() => {});
                    return null;
                  }}
                />
              </div>
            </div>
          ) : enabling ? (
            <TwoFactorSetup onDone={() => setEnabling(false)} />
          ) : (
            <div className="grid gap-4">
              <p className="flex items-center gap-2 text-sm">
                <Pill tone="draft">Off</Pill>
              </p>
              <div>
                <Button onClick={() => setEnabling(true)}>Turn on two-factor</Button>
              </div>
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}
