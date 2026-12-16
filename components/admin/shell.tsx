"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  BadgeInfo,
  Banknote,
  BookOpen,
  Network,
  CalendarDays,
  Gavel,
  HeartHandshake,
  ListChecks,
  Mail,
  Wallet,
  Scale,
  CircleHelp,
  FileDown,
  Film,
  Handshake,
  MapPinned,
  Receipt,
  Landmark,
  LayoutGrid,
  LogOut,
  Menu,
  Newspaper,
  ScrollText,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAdmin } from "@/components/admin/admin-context";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: typeof Newspaper };

const groups: { title?: string; superAdminOnly?: boolean; items: NavItem[] }[] = [
  { items: [{ href: "/dashboard", label: "Overview", icon: LayoutGrid }] },
  {
    title: "Content",
    items: [
      { href: "/dashboard/post-news", label: "News", icon: Newspaper },
      { href: "/dashboard/events", label: "Events", icon: CalendarDays },
      { href: "/dashboard/approved-movies", label: "Approved films", icon: Film },
    ],
  },
  {
    title: "People",
    items: [
      { href: "/dashboard/executive-director", label: "Executive Director", icon: UserRound },
      { href: "/dashboard/management-staff", label: "Management staff", icon: Users },
      { href: "/dashboard/leadership", label: "Supervisory leadership", icon: Landmark },
    ],
  },
  {
    title: "Directory",
    items: [
      { href: "/dashboard/associations", label: "Associations", icon: Handshake },
      { href: "/dashboard/zones", label: "Zones & offices", icon: MapPinned },
      { href: "/dashboard/faq", label: "FAQ", icon: CircleHelp },
      { href: "/dashboard/contact", label: "Contact & standards", icon: Mail },
    ],
  },
  {
    title: "Services",
    items: [
      { href: "/dashboard/licensing", label: "Licence fees", icon: Banknote },
      { href: "/dashboard/classification-fees", label: "Classification fees", icon: Receipt },
      { href: "/dashboard/classification-guide", label: "Classification guidance", icon: BadgeInfo },
      { href: "/dashboard/forms", label: "Forms & downloads", icon: FileDown },
      { href: "/dashboard/payment-guide", label: "Payment guide", icon: Wallet },
    ],
  },
  {
    title: "Pages",
    items: [
      { href: "/dashboard/about", label: "About the Board", icon: BookOpen },
      { href: "/dashboard/departments", label: "Departments", icon: Network },
      { href: "/dashboard/service-charter", label: "Service charter", icon: HeartHandshake },
      { href: "/dashboard/policy", label: "Policy", icon: Scale },
      { href: "/dashboard/action-plan", label: "Action plan", icon: ListChecks },
      { href: "/dashboard/law-enforcement", label: "Law enforcement", icon: Gavel },
    ],
  },
  {
    title: "Administration",
    superAdminOnly: true,
    items: [
      { href: "/dashboard/administrators", label: "Administrators", icon: ShieldCheck },
      { href: "/dashboard/audit", label: "Audit trail", icon: ScrollText },
    ],
  },
];

const isActive = (pathname: string, href: string) =>
  href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const admin = useAdmin();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    await authClient.signOut();
    router.replace("/sign-in");
    router.refresh();
  }

  return (
    <div className="flex h-full flex-col">
      <Link href="/dashboard" onClick={onNavigate} className="flex items-center gap-3 px-5 py-5">
        <Image src="/logo.webp" alt="" width={36} height={36} className="size-9 object-contain" unoptimized />
        <div className="leading-tight">
          <p className="text-sm font-semibold">NFVCB</p>
          <p className="text-xs text-muted-foreground">Website admin</p>
        </div>
      </Link>

      <nav aria-label="Dashboard" className="flex-1 overflow-y-auto px-3 pb-6">
        {groups
          .filter((g) => !g.superAdminOnly || admin.isSuperAdmin)
          .map((group, i) => (
            <div key={group.title ?? i} className="mt-5 first:mt-1">
              {group.title && (
                <p className="px-3 pb-2 text-xs font-medium text-muted-foreground/80">{group.title}</p>
              )}
              <ul className="grid gap-0.5">
                {group.items.map(({ href, label, icon: Icon }) => {
                  const active = isActive(pathname, href);
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex h-9 items-center gap-3 rounded-lg px-3 text-sm transition-colors",
                          active
                            ? "bg-foreground/[0.07] font-medium text-foreground"
                            : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground",
                        )}
                      >
                        <Icon className={cn("size-4", active && "text-primary")} />
                        {label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
      </nav>

      <div className="border-t border-border p-3">
        <Link
          href="/dashboard/account"
          onClick={onNavigate}
          aria-current={isActive(pathname, "/dashboard/account") ? "page" : undefined}
          className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-foreground/[0.04] aria-[current=page]:bg-foreground/[0.07]"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/12 text-xs font-semibold text-primary">
            {initials(admin.name)}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-medium">{admin.name}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {admin.isSuperAdmin ? "Super admin" : "Administrator"} · Account
            </span>
          </span>
        </Link>
        <div className="mt-1 flex items-center justify-between">
          <ThemeToggle withLabel />
          <button
            type="button"
            onClick={signOut}
            disabled={signingOut}
            className="inline-flex h-9 items-center gap-2 rounded-full px-3 text-sm text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground disabled:opacity-60"
          >
            <LogOut className="size-4" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="min-h-dvh lg:pl-64">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-foreground focus:px-4 focus:py-2 focus:text-sm focus:text-background"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-border bg-surface/60 lg:block">
        <Sidebar />
      </aside>

      <header className="glass sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border px-4 lg:hidden">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <Image src="/logo.webp" alt="" width={28} height={28} className="size-7 object-contain" unoptimized />
          <span className="text-sm font-semibold">NFVCB admin</span>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="grid size-9 place-items-center rounded-full border border-border"
        >
          <Menu className="size-4" />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-black/50"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-border bg-background shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-5 grid size-9 place-items-center rounded-full text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <main id="main" className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8 lg:px-12 lg:py-14">
        {children}
      </main>
    </div>
  );
}
