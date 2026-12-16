"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { useAdmin } from "@/components/admin/admin-context";
import {
  Button,
  Empty,
  Field,
  Loading,
  Notice,
  PageHeader,
  PublishSwitch,
  PublishedPill,
  errorText,
  fieldClass,
} from "@/components/admin/kit";
import { fromLines, textareaClass, toLines } from "@/components/admin/rows";
import { cn } from "@/lib/utils";

type Row = Doc<"associations">;

type FormState = {
  acronym: string;
  name: string;
  location: string;
  presidentRole: string;
  presidentName: string;
  secretaryRole: string;
  secretaryName: string;
  addresses: string;
  emails: string;
  phones: string;
  website: string;
  published: boolean;
};

const blank: FormState = {
  acronym: "",
  name: "",
  location: "",
  presidentRole: "National President",
  presidentName: "",
  secretaryRole: "National Secretary",
  secretaryName: "",
  addresses: "",
  emails: "",
  phones: "",
  website: "",
  published: true,
};

const fromRow = (r: Row): FormState => ({
  acronym: r.acronym,
  name: r.name,
  location: r.location,
  presidentRole: r.presidentRole,
  presidentName: r.presidentName,
  secretaryRole: r.secretaryRole,
  secretaryName: r.secretaryName,
  addresses: toLines(r.addresses),
  emails: toLines(r.emails),
  phones: toLines(r.phones),
  website: r.website ?? "",
  published: r.published,
});

export default function AssociationsPage() {
  const admin = useAdmin();
  const rows = useQuery(api.associations.listAll);
  const save = useMutation(api.associations.save);
  const setPublished = useMutation(api.associations.setPublished);
  const remove = useMutation(api.associations.remove);

  const [editing, setEditing] = useState<Id<"associations"> | "new" | null>(null);
  const [form, setForm] = useState<FormState>(blank);
  const [busy, setBusy] = useState(false);
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows?.filter((r) => !q || `${r.acronym} ${r.name} ${r.location}`.toLowerCase().includes(q));
  }, [rows, query]);

  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  function open(row?: Row) {
    setEditing(row ? row._id : "new");
    setForm(row ? fromRow(row) : blank);
    setError(null);
    setFlash(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await save({
        id: editing === "new" ? undefined : (editing as Id<"associations">),
        acronym: form.acronym,
        name: form.name,
        location: form.location,
        presidentRole: form.presidentRole,
        presidentName: form.presidentName,
        secretaryRole: form.secretaryRole,
        secretaryName: form.secretaryName,
        addresses: fromLines(form.addresses),
        emails: fromLines(form.emails),
        phones: fromLines(form.phones),
        website: form.website || undefined,
        published: form.published,
      });
      setFlash(`Saved ${form.acronym.toUpperCase()}.`);
      setEditing(null);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function rowAction(id: string, fn: () => Promise<unknown>, done: string) {
    setRowBusy(id);
    setFlash(null);
    try {
      await fn();
      setFlash(done);
    } catch (err) {
      setFlash(errorText(err));
    } finally {
      setRowBusy(null);
    }
  }

  const input = (key: keyof FormState, label: string, opts: { placeholder?: string; hint?: string; className?: string } = {}) => (
    <Field label={label} htmlFor={`a-${key}`} hint={opts.hint}>
      <input
        id={`a-${key}`}
        value={form[key] as string}
        placeholder={opts.placeholder}
        onChange={(e) => set({ [key]: e.target.value } as Partial<FormState>)}
        className={cn(fieldClass, opts.className)}
      />
    </Field>
  );

  return (
    <div className="space-y-10">
      <PageHeader
        label="Directory"
        title="Associations & guilds"
        lead="The professional bodies listed on the public Associations page."
        actions={
          editing === null && (
            <Button onClick={() => open()}>
              <Plus className="size-4" /> Add association
            </Button>
          )
        }
      />

      {flash && editing === null && <Notice tone="success">{flash}</Notice>}

      {editing !== null && (
        <form onSubmit={submit} noValidate className="rounded-2xl border border-border p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-lg font-semibold tracking-tight">
              {editing === "new" ? "Add association" : `Edit ${form.acronym}`}
            </h2>
            <button type="button" onClick={() => setEditing(null)} aria-label="Close" className="text-muted-foreground hover:text-foreground">
              <X className="size-5" />
            </button>
          </div>
          <div className="mt-6 grid gap-5">
            <div className="grid gap-5 sm:grid-cols-[10rem_1fr_12rem]">
              {input("acronym", "Acronym", { placeholder: "AGN", className: "uppercase" })}
              {input("name", "Full name", { placeholder: "Actors Guild of Nigeria" })}
              {input("location", "Location", { placeholder: "Lagos", hint: "State, or FCT" })}
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              {input("presidentRole", "Leader's title")}
              {input("presidentName", "Leader's name")}
              {input("secretaryRole", "Secretary's title")}
              {input("secretaryName", "Secretary's name")}
            </div>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Addresses" htmlFor="a-addresses" hint="One per line.">
                <textarea id="a-addresses" rows={3} value={form.addresses} onChange={(e) => set({ addresses: e.target.value })} className={textareaClass} />
              </Field>
              <Field label="Emails" htmlFor="a-emails" hint="One per line.">
                <textarea id="a-emails" rows={3} value={form.emails} onChange={(e) => set({ emails: e.target.value })} className={textareaClass} />
              </Field>
              <Field label="Phone numbers" htmlFor="a-phones" hint="Optional. One per line.">
                <textarea id="a-phones" rows={3} value={form.phones} onChange={(e) => set({ phones: e.target.value })} className={textareaClass} />
              </Field>
            </div>
            <div className="max-w-md">{input("website", "Website", { placeholder: "Optional, e.g. agn.org.ng" })}</div>
            <PublishSwitch published={form.published} onChange={(v) => set({ published: v })} />
            {error && <Notice tone="danger">{error}</Notice>}
            <div className="flex gap-2">
              <Button type="submit" busy={busy}>
                {editing === "new" ? "Add association" : "Save changes"}
              </Button>
              <Button variant="ghost" onClick={() => setEditing(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </form>
      )}

      {rows === undefined ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty title="No associations yet" />
      ) : (
        <section className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${rows.length} associations`}
              aria-label="Search associations"
              className={cn(fieldClass, "rounded-full pl-9")}
            />
          </div>
          <ul className="divide-y divide-border border-y border-border">
            {visible?.map((r) => (
              <li key={r._id} className="flex flex-wrap items-center gap-4 py-3.5 sm:flex-nowrap">
                <span className="w-20 shrink-0 font-mono text-sm font-semibold">{r.acronym}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{r.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {r.location} · {r.presidentName}
                  </p>
                </div>
                <PublishedPill published={r.published} />
                <div className="flex shrink-0 gap-1">
                  <Button
                    variant="small"
                    busy={rowBusy === r._id}
                    onClick={() =>
                      rowAction(r._id, () => setPublished({ id: r._id, published: !r.published }), r.published ? `${r.acronym} is hidden.` : `${r.acronym} is live.`)
                    }
                  >
                    {r.published ? "Hide" : "Publish"}
                  </Button>
                  <Button variant="small" onClick={() => open(r)} aria-label={`Edit ${r.acronym}`}>
                    <Pencil className="size-3.5" />
                  </Button>
                  {admin.isSuperAdmin && (
                    <Button
                      variant="small"
                      className="text-destructive"
                      aria-label={`Delete ${r.acronym}`}
                      onClick={() => {
                        if (!window.confirm(`Delete ${r.acronym}? To take it off the site for now, use Hide.`)) return;
                        rowAction(r._id, () => remove({ id: r._id }), `${r.acronym} deleted.`);
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
