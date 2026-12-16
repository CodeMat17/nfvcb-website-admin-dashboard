"use client";

import { useState, type FormEvent } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { Check, Copy, KeyRound, LockOpen, Plus, UserMinus, UserPlus } from "lucide-react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdmin } from "@/components/admin/admin-context";
import {
  Button,
  Empty,
  Field,
  Loading,
  Notice,
  PageHeader,
  Pill,
  errorText,
  fieldClass,
  formatDateTime,
  timeAgo,
} from "@/components/admin/kit";

type Row = FunctionReturnType<typeof api.admins.list>[number];
type Issued = { name: string; email: string; tempPassword: string; expiresAt: number; reset: boolean };

function status(row: Row) {
  if (row.status === "deactivated") return <Pill tone="draft">Deactivated</Pill>;
  if (row.lockedUntil) return <Pill tone="danger">Locked until {new Date(row.lockedUntil).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" })}</Pill>;
  if (row.mustChangePassword) {
    const expired = !!row.tempPasswordExpiresAt && row.tempPasswordExpiresAt < Date.now();
    return expired ? (
      <Pill tone="danger">Temporary password expired</Pill>
    ) : (
      <Pill tone="warn">Waiting for first sign-in</Pill>
    );
  }
  return <Pill tone="live">Active</Pill>;
}

function TempPassword({ issued, onClose }: { issued: Issued; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const message = `Your NFVCB website admin account is ready.\n\nSign in at: ${window.location.origin}/sign-in\nEmail: ${issued.email}\nTemporary password: ${issued.tempPassword}\n\nIt expires ${formatDateTime(issued.expiresAt)}. You'll be asked to choose your own password when you sign in.`;
  return (
    <div className="rounded-2xl border border-primary/30 bg-primary/[0.06] p-6">
      <p className="text-sm font-medium text-primary">
        {issued.reset ? "New temporary password" : "Administrator added"} · shown once
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        Send this to {issued.name} through a channel you trust (in person, phone or a direct message). It expires{" "}
        {formatDateTime(issued.expiresAt)}, and they must choose their own password when they sign in.
      </p>
      <p className="mt-5 select-all font-mono text-2xl tracking-wider">{issued.tempPassword}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(message);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? "Copied" : "Copy sign-in message"}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Done, I&apos;ve sent it
        </Button>
      </div>
    </div>
  );
}

function AddForm({ onIssued, onCancel }: { onIssued: (i: Issued) => void; onCancel: () => void }) {
  const add = useAction(api.admins.addAdministrator);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await add({ name: name.trim(), email: email.trim().toLowerCase() });
      onIssued({ name: name.trim(), email: email.trim().toLowerCase(), ...res, reset: false });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-border p-6">
      <h2 className="text-base font-semibold">Add an administrator</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        They can create, edit, publish and hide content. Only you can delete content or manage administrators.
      </p>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <Field label="Full name" htmlFor="new-name">
          <input id="new-name" required value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} />
        </Field>
        <Field label="Email address" htmlFor="new-email" hint="They sign in with this.">
          <input
            id="new-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={fieldClass}
          />
        </Field>
      </div>
      {error && (
        <div className="mt-5">
          <Notice tone="danger">{error}</Notice>
        </div>
      )}
      <div className="mt-6 flex gap-2">
        <Button type="submit" busy={busy}>
          <UserPlus className="size-4" />
          Add and create temporary password
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function RowActions({ row, onIssued }: { row: Row; onIssued: (i: Issued) => void }) {
  const reset = useAction(api.admins.resetPassword);
  const setStatus = useAction(api.admins.setStatus);
  const unlock = useMutation(api.admins.unlock);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(key: string, fn: () => Promise<unknown>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(key);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  }

  const id = row._id as Id<"admins">;
  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <div className="flex flex-wrap gap-1.5 sm:justify-end">
        {row.lockedUntil && (
          <Button variant="small" busy={busy === "unlock"} onClick={() => run("unlock", () => unlock({ id }))}>
            <LockOpen className="size-3.5" />
            Unlock
          </Button>
        )}
        {row.status === "active" && (
          <Button
            variant="small"
            busy={busy === "reset"}
            onClick={() =>
              run(
                "reset",
                async () => {
                  const res = await reset({ id });
                  onIssued({ name: row.name, email: row.email, ...res, reset: true });
                },
                `Issue a new temporary password for ${row.name}? Their current password stops working and they are signed out.`,
              )
            }
          >
            <KeyRound className="size-3.5" />
            Reset password
          </Button>
        )}
        {row.status === "active" ? (
          <Button
            variant="small"
            busy={busy === "status"}
            className="text-destructive"
            onClick={() =>
              run(
                "status",
                () => setStatus({ id, status: "deactivated" }),
                `Deactivate ${row.name}? They are signed out at once and can't sign in until you reactivate them. Their past work and audit entries are kept.`,
              )
            }
          >
            <UserMinus className="size-3.5" />
            Deactivate
          </Button>
        ) : (
          <Button variant="small" busy={busy === "status"} onClick={() => run("status", () => setStatus({ id, status: "active" }))}>
            <UserPlus className="size-3.5" />
            Reactivate
          </Button>
        )}
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

export default function AdministratorsPage() {
  const me = useAdmin();
  const rows = useQuery(api.admins.list, me.isSuperAdmin ? {} : "skip");
  const [adding, setAdding] = useState(false);
  const [issued, setIssued] = useState<Issued | null>(null);

  if (!me.isSuperAdmin) {
    return <Empty title="Super admin only">Only the super admin can manage administrators.</Empty>;
  }

  return (
    <div className="space-y-10">
      <PageHeader
        label="Administration"
        title="Administrators"
        lead="Who can sign in to this dashboard."
        actions={
          !adding && (
            <Button
              onClick={() => {
                setAdding(true);
                setIssued(null);
              }}
            >
              <Plus className="size-4" />
              Add administrator
            </Button>
          )
        }
      />

      {issued && <TempPassword issued={issued} onClose={() => setIssued(null)} />}
      {adding && (
        <AddForm
          onCancel={() => setAdding(false)}
          onIssued={(i) => {
            setAdding(false);
            setIssued(i);
          }}
        />
      )}

      {rows === undefined ? (
        <Loading />
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {rows.map((row) => (
            <li key={row._id} className="grid gap-4 py-5 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{row.name}</p>
                  {row.role === "superAdmin" ? <Pill>Super admin</Pill> : null}
                  {row._id === me._id && <span className="text-xs text-muted-foreground">(you)</span>}
                </div>
                <p className="mt-0.5 truncate text-sm text-muted-foreground">{row.email}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                  {status(row)}
                  <span>
                    {row.lastSignInAt ? `Last signed in ${timeAgo(row.lastSignInAt)}` : "Never signed in"}
                  </span>
                  {row.mustChangePassword && row.tempPasswordExpiresAt && row.tempPasswordExpiresAt > Date.now() && (
                    <span>Temporary password expires {formatDateTime(row.tempPasswordExpiresAt)}</span>
                  )}
                </div>
              </div>
              {row.role !== "superAdmin" && (
                <RowActions
                  row={row}
                  onIssued={(i) => {
                    setAdding(false);
                    setIssued(i);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
