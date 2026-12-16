"use client";

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * Building blocks shared by every dashboard screen, in the public site's
 * language: Inter set tight, near-monochrome with emerald for small accents,
 * hairline rules rather than heavy card chrome, pill buttons.
 */

const focus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export const btn = {
  primary: cn(
    "inline-flex h-10 items-center justify-center gap-2 rounded-full bg-foreground px-5 text-sm font-medium text-background transition-colors hover:bg-foreground/85 disabled:pointer-events-none disabled:opacity-50",
    focus,
  ),
  secondary: cn(
    "inline-flex h-10 items-center justify-center gap-2 rounded-full border border-border px-5 text-sm font-medium text-foreground transition-colors hover:bg-foreground/[0.05] disabled:pointer-events-none disabled:opacity-50",
    focus,
  ),
  danger: cn(
    "inline-flex h-10 items-center justify-center gap-2 rounded-full bg-destructive/10 px-5 text-sm font-medium text-destructive transition-colors hover:bg-destructive/20 disabled:pointer-events-none disabled:opacity-50",
    focus,
  ),
  ghost: cn(
    "inline-flex h-9 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground disabled:pointer-events-none disabled:opacity-50",
    focus,
  ),
  small: cn(
    "inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium text-foreground transition-colors hover:bg-foreground/[0.05] disabled:pointer-events-none disabled:opacity-50",
    focus,
  ),
};

export const fieldClass =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-60";

export function Button({
  variant = "primary",
  busy,
  className,
  children,
  disabled,
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof btn; busy?: boolean }) {
  return (
    <button
      type="button"
      className={cn(btn[variant], className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...props}
    >
      {busy && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

/** A dot and a word: the small label that sits above headings. */
export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("flex items-center gap-2 text-sm font-medium text-primary", className)}>
      <span className="size-1.5 rounded-full bg-primary" />
      {children}
    </p>
  );
}

/** The heading at the top of each screen, with its actions on the right. */
export function PageHeader({
  label,
  title,
  lead,
  actions,
  back,
}: {
  label?: string;
  title: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="flex flex-col gap-6 border-b border-border pb-8 lg:flex-row lg:items-end lg:justify-between">
      <div className="max-w-3xl">
        {back && (
          <Link
            href={back.href}
            className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            ← {back.label}
          </Link>
        )}
        {label && <Label className="mb-4">{label}</Label>}
        <h1 className="text-3xl font-semibold leading-[1.1] tracking-[-0.035em] sm:text-4xl">
          {title}
          {lead && <span className="text-muted-foreground"> {lead}</span>}
        </h1>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** A titled group within a screen, ruled off from the one above. */
export function Section({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("grid gap-6 py-10 lg:grid-cols-[16rem_1fr] lg:gap-12", className)}>
      <div>
        <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        {description && <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>}
        {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="grid gap-2">
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

const tones = {
  live: "bg-primary/12 text-primary",
  draft: "bg-foreground/[0.07] text-muted-foreground",
  warn: "bg-gold/15 text-gold",
  danger: "bg-destructive/12 text-destructive",
  neutral: "border border-border text-muted-foreground",
};

export function Pill({ tone = "neutral", children, className }: { tone?: keyof typeof tones; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function PublishedPill({ published }: { published: boolean }) {
  return (
    <Pill tone={published ? "live" : "draft"}>
      <span className={cn("size-1.5 rounded-full", published ? "bg-primary" : "bg-muted-foreground/60")} />
      {published ? "Live" : "Hidden"}
    </Pill>
  );
}

/** An on/off switch that says what it does, for publishing. */
export function PublishSwitch({
  published,
  onChange,
  busy,
  label = "Show on the website",
}: {
  published: boolean;
  onChange: (next: boolean) => void;
  busy?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={published}
      disabled={busy}
      onClick={() => onChange(!published)}
      className={cn("group inline-flex items-center gap-2.5 text-sm disabled:opacity-60", focus, "rounded-full")}
    >
      <span
        className={cn(
          "relative h-5 w-9 rounded-full transition-colors",
          published ? "bg-primary" : "bg-foreground/15",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-4 rounded-full bg-background shadow transition-transform",
            published ? "translate-x-4.5" : "translate-x-0.5",
          )}
        />
      </span>
      <span className="text-muted-foreground group-hover:text-foreground">{label}</span>
    </button>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-border px-6 py-14 text-center">
      <p className="font-medium">{title}</p>
      {children && <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">{children}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 py-16 text-sm text-muted-foreground" role="status">
      <Loader2 className="size-4 animate-spin" />
      {label}…
    </div>
  );
}

export function Notice({ tone = "neutral", children }: { tone?: "neutral" | "danger" | "warn" | "success"; children: ReactNode }) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "rounded-xl border px-4 py-3 text-sm",
        tone === "danger" && "border-destructive/30 bg-destructive/8 text-destructive",
        tone === "warn" && "border-gold/30 bg-gold/10 text-foreground",
        tone === "success" && "border-primary/30 bg-primary/8 text-foreground",
        tone === "neutral" && "border-border bg-surface text-foreground",
      )}
    >
      {children}
    </div>
  );
}

const dateFmt = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("en-NG", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export const formatDate = (ms: number) => dateFmt.format(ms);
export const formatDateTime = (ms: number) => dateTimeFmt.format(ms);

export function timeAgo(ms: number) {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} d ago`;
  return formatDate(ms);
}

/** A ConvexError's data, or an Error's message, as one sentence for the screen. */
export function errorText(err: unknown, fallback = "Something went wrong. Try again.") {
  if (err && typeof err === "object" && "data" in err) {
    const data = (err as { data: unknown }).data;
    if (typeof data === "string") return data;
    if (data && typeof data === "object" && "message" in data) return String((data as { message: unknown }).message);
  }
  if (err instanceof Error && err.message) {
    // Convex prefixes server errors with request details; keep the sentence.
    const m = err.message.match(/Uncaught (?:ConvexError|Error): (.*?)(?:\n|$)/);
    return m ? m[1] : err.message;
  }
  return fallback;
}
