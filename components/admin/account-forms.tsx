"use client";

import { useState, type FormEvent } from "react";
import { useAction, useMutation } from "convex/react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Download } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { Button, Field, Notice, errorText, fieldClass } from "@/components/admin/kit";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------ Passwords */

const rules = [
  { test: (p: string) => p.length >= 12, text: "At least 12 characters" },
  {
    test: (p: string) => [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(p)).length >= 3,
    text: "Three of: lowercase, uppercase, numbers, symbols",
  },
];

export function ChangePasswordForm({
  temporary,
  onDone,
}: {
  /** First sign-in: the "current" password is the temporary one. */
  temporary?: boolean;
  onDone?: () => void;
}) {
  const change = useAction(api.admins.changeOwnPassword);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (next !== confirm) {
      setError("The two new passwords don't match.");
      return;
    }
    setBusy(true);
    try {
      await change({ currentPassword: current, newPassword: next });
      setCurrent("");
      setNext("");
      setConfirm("");
      setSaved(true);
      onDone?.();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid max-w-md gap-5">
      {error && <Notice tone="danger">{error}</Notice>}
      {saved && !temporary && <Notice tone="success">Password changed.</Notice>}
      <Field label={temporary ? "Temporary password" : "Current password"} htmlFor="pw-current">
        <input
          id="pw-current"
          type="password"
          autoComplete="current-password"
          required
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          className={cn(fieldClass, temporary && "font-mono")}
        />
      </Field>
      <Field label="New password" htmlFor="pw-new">
        <input
          id="pw-new"
          type="password"
          autoComplete="new-password"
          required
          value={next}
          onChange={(e) => {
            setNext(e.target.value);
            setSaved(false);
          }}
          className={fieldClass}
        />
        <ul className="grid gap-1 text-xs">
          {rules.map((r) => {
            const ok = r.test(next);
            return (
              <li key={r.text} className={cn("flex items-center gap-1.5", ok ? "text-primary" : "text-muted-foreground")}>
                <Check className={cn("size-3.5", !ok && "opacity-30")} />
                {r.text}
              </li>
            );
          })}
        </ul>
      </Field>
      <Field label="New password again" htmlFor="pw-confirm">
        <input
          id="pw-confirm"
          type="password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className={fieldClass}
        />
      </Field>
      <div>
        <Button type="submit" busy={busy}>
          {temporary ? "Set my password" : "Change password"}
        </Button>
      </div>
    </form>
  );
}

/* ----------------------------------------------------------- Two-factor */

function secretFrom(uri: string) {
  try {
    return new URL(uri).searchParams.get("secret") ?? "";
  } catch {
    return "";
  }
}

export function BackupCodes({ codes }: { codes: string[] }) {
  const [copied, setCopied] = useState(false);
  const text = codes.join("\n");
  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <ol className="grid grid-cols-2 gap-x-6 gap-y-2 font-mono text-sm">
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ol>
      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium hover:bg-foreground/[0.05]"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
        <a
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium hover:bg-foreground/[0.05]"
          href={`data:text/plain;charset=utf-8,${encodeURIComponent(`NFVCB Admin backup codes\nEach code works once.\n\n${text}\n`)}`}
          download="nfvcb-admin-backup-codes.txt"
        >
          <Download className="size-3.5" />
          Download
        </a>
      </div>
    </div>
  );
}

/**
 * Turning on two-factor: confirm the password, scan the QR code, save the
 * backup codes, then prove the app works with one code.
 */
export function TwoFactorSetup({ onDone }: { onDone?: () => void }) {
  const sync = useMutation(api.admins.syncTwoFactor);
  const [password, setPassword] = useState("");
  const [setup, setSetup] = useState<{ uri: string; codes: string[] } | null>(null);
  const [savedCodes, setSavedCodes] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { data, error } = await authClient.twoFactor.enable({ password });
    setBusy(false);
    if (error || !data) {
      setError(authErrorMessage(error, "That password is incorrect."));
      return;
    }
    setPassword("");
    setSetup({ uri: data.totpURI, codes: data.backupCodes });
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await authClient.twoFactor.verifyTotp({ code: code.replace(/\s/g, "") });
    if (error) {
      setBusy(false);
      setError(authErrorMessage(error, "That code didn't work. Check the time on your phone and try again."));
      return;
    }
    try {
      await sync({});
    } catch {
      // The server hook records the change too; this is only a backstop.
    }
    setBusy(false);
    onDone?.();
  }

  if (!setup) {
    return (
      <form onSubmit={start} className="grid max-w-md gap-5">
        {error && <Notice tone="danger">{error}</Notice>}
        <Field label="Your password" htmlFor="tf-password" hint="To confirm it's you before adding an authenticator.">
          <input
            id="tf-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={fieldClass}
          />
        </Field>
        <div>
          <Button type="submit" busy={busy}>
            Continue
          </Button>
        </div>
      </form>
    );
  }

  const secret = secretFrom(setup.uri);
  return (
    <div className="grid gap-8">
      <div className="grid gap-5 sm:grid-cols-[auto_1fr] sm:items-start">
        <div className="w-fit rounded-2xl bg-white p-3">
          <QRCodeSVG value={setup.uri} size={168} marginSize={0} />
        </div>
        <div className="text-sm">
          <p className="font-medium">1. Scan this with an authenticator app</p>
          <p className="mt-1.5 text-muted-foreground">
            Google Authenticator, Microsoft Authenticator, 1Password or any app that shows 6-digit codes. Can&apos;t scan?
            Enter this key instead:
          </p>
          <p className="mt-3 break-all rounded-lg bg-surface px-3 py-2 font-mono text-xs">{secret}</p>
        </div>
      </div>

      <div className="grid gap-3 text-sm">
        <p className="font-medium">2. Save your backup codes</p>
        <p className="text-muted-foreground">
          If you lose your phone, each of these codes signs you in once. Keep them somewhere safe and offline. They
          won&apos;t be shown again.
        </p>
        <BackupCodes codes={setup.codes} />
        <label className="flex items-center gap-2.5">
          <input
            type="checkbox"
            checked={savedCodes}
            onChange={(e) => setSavedCodes(e.target.checked)}
            className="size-4 accent-[var(--primary)]"
          />
          I&apos;ve saved my backup codes
        </label>
      </div>

      <form onSubmit={verify} className="grid max-w-md gap-4 text-sm">
        <p className="font-medium">3. Enter the code from the app</p>
        {error && <Notice tone="danger">{error}</Notice>}
        <input
          aria-label="6-digit code"
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]{6,7}"
          maxLength={7}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className={cn(fieldClass, "h-12 font-mono text-lg tracking-[0.3em]")}
        />
        <div>
          <Button type="submit" busy={busy} disabled={!savedCodes}>
            Turn on two-factor
          </Button>
        </div>
      </form>
    </div>
  );
}
