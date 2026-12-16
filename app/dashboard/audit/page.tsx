"use client";

import { useMemo, useState } from "react";
import { usePaginatedQuery, useQuery } from "convex/react";
import { ChevronDown } from "lucide-react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdmin } from "@/components/admin/admin-context";
import { Button, Empty, Loading, PageHeader, Pill, formatDateTime } from "@/components/admin/kit";
import { cn } from "@/lib/utils";

type Entry = FunctionReturnType<typeof api.audit.list>["page"][number];
type Category = "auth" | "users" | "content";

const categories: { value: Category | undefined; label: string }[] = [
  { value: undefined, label: "Everything" },
  { value: "auth", label: "Sign-ins & security" },
  { value: "users", label: "Administrators" },
  { value: "content", label: "Content" },
];

const periods = [
  { value: "", label: "Any time" },
  { value: "1", label: "Last 24 hours" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

const failure = /fail|locked|blocked|refused/i;

function tone(e: Entry) {
  if (failure.test(e.action) || failure.test(e.summary)) return "danger" as const;
  if (/delete|deactivat/i.test(e.action)) return "warn" as const;
  return "neutral" as const;
}

const categoryLabel: Record<Category, string> = { auth: "Security", users: "Administrators", content: "Content" };

function EntryRow({ entry }: { entry: Entry }) {
  const [open, setOpen] = useState(false);
  const changes = entry.changes ?? [];
  return (
    <li className="py-4">
      <div className="grid gap-2 sm:grid-cols-[11rem_1fr] sm:gap-6">
        <p className="text-xs tabular-nums text-muted-foreground sm:pt-0.5">{formatDateTime(entry.at)}</p>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={tone(entry)}>{categoryLabel[entry.category]}</Pill>
            <p className="text-sm">
              <span className="font-medium">{entry.actorName}</span>{" "}
              <span className="text-muted-foreground">{entry.summary}</span>
            </p>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-4 text-xs text-muted-foreground">
            {entry.actorEmail && <span>{entry.actorEmail}</span>}
            {entry.ip && <span>IP {entry.ip}</span>}
            {changes.length > 0 && (
              <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                className="inline-flex items-center gap-1 font-medium text-foreground hover:text-primary"
              >
                {changes.length} {changes.length === 1 ? "change" : "changes"}
                <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
              </button>
            )}
          </div>
          {open && (
            <dl className="mt-3 divide-y divide-border rounded-xl border border-border text-sm">
              {changes.map((c, i) => (
                <div key={`${c.field}-${i}`} className="grid gap-2 p-3 sm:grid-cols-[9rem_1fr_1fr] sm:gap-4">
                  <dt className="font-medium">{c.field}</dt>
                  <dd className="min-w-0">
                    <span className="block text-xs text-muted-foreground">Before</span>
                    <span className="break-words text-muted-foreground line-through decoration-destructive/40">
                      {c.before || "—"}
                    </span>
                  </dd>
                  <dd className="min-w-0">
                    <span className="block text-xs text-muted-foreground">After</span>
                    <span className="break-words">{c.after || "—"}</span>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>
    </li>
  );
}

export default function AuditPage() {
  const me = useAdmin();
  const [category, setCategory] = useState<Category | undefined>(undefined);
  const [actorId, setActorId] = useState<string>("");
  const [period, setPeriod] = useState("");
  // Fixed when the filter changes, so the query's arguments stay stable.
  const since = useMemo(() => (period ? Date.now() - Number(period) * 86_400_000 : undefined), [period]);

  const people = useQuery(api.admins.list, me.isSuperAdmin ? {} : "skip");
  const { results, status, loadMore } = usePaginatedQuery(
    api.audit.list,
    me.isSuperAdmin
      ? { category, actorId: actorId ? (actorId as Id<"admins">) : undefined, since }
      : "skip",
    { initialNumItems: 40 },
  );

  if (!me.isSuperAdmin) return <Empty title="Super admin only">Only the super admin can read the audit trail.</Empty>;

  const select =
    "h-9 rounded-full border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="space-y-8">
      <PageHeader
        label="Administration"
        title="Audit trail"
        lead="Every sign-in, account change and content change, newest first. Entries can't be edited or removed."
      />

      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Kind of activity" className="flex flex-wrap gap-1 rounded-full border border-border p-1">
          {categories.map((c) => (
            <button
              key={c.label}
              role="tab"
              aria-selected={category === c.value}
              onClick={() => setCategory(c.value)}
              className={cn(
                "h-8 rounded-full px-3.5 text-sm transition-colors",
                category === c.value ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
        <select aria-label="Person" value={actorId} onChange={(e) => setActorId(e.target.value)} className={select}>
          <option value="">Everyone</option>
          {people?.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </select>
        <select aria-label="Period" value={period} onChange={(e) => setPeriod(e.target.value)} className={select}>
          {periods.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
      </div>

      {status === "LoadingFirstPage" ? (
        <Loading />
      ) : results.length === 0 ? (
        <Empty title="Nothing recorded">No activity matches these filters.</Empty>
      ) : (
        <>
          <ul className="divide-y divide-border border-y border-border">
            {results.map((e) => (
              <EntryRow key={e._id} entry={e} />
            ))}
          </ul>
          {status !== "Exhausted" && (
            <div className="flex justify-center">
              <Button variant="secondary" busy={status === "LoadingMore"} onClick={() => loadMore(40)}>
                Show older entries
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
