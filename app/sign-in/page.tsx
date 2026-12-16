"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { AuthFrame } from "@/components/admin/auth-frame";
import { Button, Field, Notice, fieldClass } from "@/components/admin/kit";

type Step = "password" | "totp" | "backup";

function SignIn() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const destination = next && next.startsWith("/dashboard") ? next : "/dashboard";

  const [step, setStep] = useState<Step>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const done = () => {
    router.replace(destination);
    router.refresh();
  };

  async function submitPassword(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { data, error } = await authClient.signIn.email({ email: email.trim().toLowerCase(), password });
    setBusy(false);
    if (error) {
      setError(authErrorMessage(error, "Invalid email or password."));
      return;
    }
    if (data && "twoFactorRedirect" in data && data.twoFactorRedirect) {
      setPassword("");
      setStep("totp");
      return;
    }
    done();
  }

  async function submitCode(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const value = code.replace(/\s/g, "");
    const { error } =
      step === "totp"
        ? await authClient.twoFactor.verifyTotp({ code: value })
        : await authClient.twoFactor.verifyBackupCode({ code: value });
    setBusy(false);
    if (error) {
      setError(authErrorMessage(error, "That code didn't work. Try again."));
      return;
    }
    done();
  }

  if (step !== "password") {
    const totp = step === "totp";
    return (
      <AuthFrame
        step="Step 2 of 2"
        title={totp ? "Enter your authenticator code" : "Use a backup code"}
        lead={
          totp
            ? "Open your authenticator app and type the 6-digit code shown for NFVCB Admin."
            : "Type one of the backup codes you saved when you turned on two-factor. Each code works once."
        }
        footer={
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <button
              type="button"
              className="underline-offset-4 hover:text-foreground hover:underline"
              onClick={() => {
                setStep(totp ? "backup" : "totp");
                setCode("");
                setError(null);
              }}
            >
              {totp ? "Lost your phone? Use a backup code" : "Use the authenticator app instead"}
            </button>
            <button
              type="button"
              className="underline-offset-4 hover:text-foreground hover:underline"
              onClick={() => {
                setStep("password");
                setCode("");
                setError(null);
              }}
            >
              Start again
            </button>
          </div>
        }
      >
        <form onSubmit={submitCode} className="grid gap-5">
          {error && <Notice tone="danger">{error}</Notice>}
          <Field label={totp ? "6-digit code" : "Backup code"} htmlFor="code">
            <input
              id="code"
              autoFocus
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode={totp ? "numeric" : "text"}
              autoComplete="one-time-code"
              pattern={totp ? "[0-9 ]{6,7}" : undefined}
              maxLength={totp ? 7 : 32}
              className={`${fieldClass} h-12 font-mono text-lg tracking-[0.3em]`}
            />
          </Field>
          <Button type="submit" busy={busy} className="h-11">
            Verify and sign in
          </Button>
        </form>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      title="Sign in"
      lead="For NFVCB website administrators. Accounts are created by the super admin."
      footer="Forgotten your password, or locked out? Ask the super admin to issue you a new temporary password."
    >
      <form onSubmit={submitPassword} className="grid gap-5">
        {error && <Notice tone="danger">{error}</Notice>}
        <Field label="Email address" htmlFor="email">
          <input
            id="email"
            type="email"
            autoComplete="username"
            autoFocus
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={fieldClass}
          />
        </Field>
        <Field label="Password" htmlFor="password">
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${fieldClass} pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>
        <Button type="submit" busy={busy} className="h-11">
          Sign in
        </Button>
      </form>
    </AuthFrame>
  );
}

export default function SignInPage() {
  return (
    <Suspense>
      <SignIn />
    </Suspense>
  );
}
