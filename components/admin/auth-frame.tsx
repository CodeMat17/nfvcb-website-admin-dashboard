import Image from "next/image";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/theme-toggle";

/** The quiet, centred page used for sign-in and the account steps before the dashboard. */
export function AuthFrame({
  step,
  title,
  lead,
  children,
  footer,
}: {
  step?: string;
  title: string;
  lead?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="relative flex min-h-dvh flex-col">
      <div aria-hidden className="spotlight pointer-events-none absolute inset-0" />
      <header className="relative flex items-center justify-between px-5 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          <Image src="/logo.webp" alt="" width={36} height={36} className="size-9 object-contain" unoptimized />
          <div className="leading-tight">
            <p className="text-sm font-semibold">NFVCB</p>
            <p className="text-xs text-muted-foreground">Website admin</p>
          </div>
        </div>
        <ThemeToggle />
      </header>

      <main className="relative flex flex-1 items-center justify-center px-5 pb-16 pt-6">
        <div className="w-full max-w-md">
          {step && (
            <p className="mb-4 flex items-center gap-2 text-sm font-medium text-primary">
              <span className="size-1.5 rounded-full bg-primary" />
              {step}
            </p>
          )}
          <h1 className="text-3xl font-semibold leading-[1.1] tracking-[-0.035em]">{title}</h1>
          {lead && <p className="mt-3 text-[0.9375rem] text-muted-foreground">{lead}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 border-t border-border pt-6 text-sm text-muted-foreground">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
