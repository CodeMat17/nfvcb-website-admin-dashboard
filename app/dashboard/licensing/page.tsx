"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdmin } from "@/components/admin/admin-context";
import { Button, Field, Loading, Notice, PageHeader, errorText, fieldClass } from "@/components/admin/kit";
import { MoveButtons, Rows, textareaClass } from "@/components/admin/rows";
import { cn } from "@/lib/utils";

type Category = FunctionReturnType<typeof api.licensing.listAll>[number];
type Licence = Category["licences"][number];

const ngn = (n: number) => `₦${n.toLocaleString("en-NG")}`;
/** Read a naira figure typed with or without commas. */
const parseAmount = (s: string) => Number(s.replace(/[₦,\s]/g, ""));

function LicenceForm({
  categories,
  categoryId,
  licence,
  onDone,
}: {
  categories: Category[];
  categoryId: Id<"licenceCategories">;
  licence?: Licence;
  onDone: (message: string) => void;
}) {
  const save = useMutation(api.licensing.saveLicence);
  const [category, setCategory] = useState(licence?.categoryId ?? categoryId);
  const [name, setName] = useState(licence?.name ?? "");
  const [desc, setDesc] = useState(licence?.desc ?? "");
  const [amount, setAmount] = useState(licence ? licence.amount.toLocaleString("en-NG") : "");
  const [unit, setUnit] = useState(licence?.unit ?? "");
  const [meta, setMeta] = useState(licence?.meta ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseAmount(amount);
    if (!amount.trim() || !Number.isFinite(value)) {
      setError("Enter the fee as a number of naira, e.g. 250,000.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await save({ id: licence?._id, categoryId: category, name, desc, amount: value, unit: unit || undefined, meta });
      onDone(licence ? `Saved ${name}.` : `Added ${name}.`);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="my-3 grid gap-5 rounded-2xl border border-border bg-surface/50 p-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Licence name" htmlFor="l-name">
          <input id="l-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} />
        </Field>
        <Field label="Category" htmlFor="l-cat">
          <select
            id="l-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value as Id<"licenceCategories">)}
            className={fieldClass}
          >
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.title}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Description" htmlFor="l-desc">
        <textarea id="l-desc" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} className={textareaClass} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Fee (₦)" htmlFor="l-amount">
          <input
            id="l-amount"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="250,000"
            className={cn(fieldClass, "font-mono")}
          />
        </Field>
        <Field label="Unit" htmlFor="l-unit" hint="Optional, e.g. “per annum” or “per outlet”.">
          <input id="l-unit" value={unit} onChange={(e) => setUnit(e.target.value)} className={fieldClass} />
        </Field>
      </div>
      <div className="grid gap-2">
        <p className="text-sm font-medium">Details</p>
        <p className="text-xs text-muted-foreground">Short facts shown under the fee, such as validity or renewal.</p>
        <Rows rows={meta} onChange={setMeta} blank={() => ({ label: "", value: "" })} addLabel="Add detail">
          {(m, set, i) => (
            <div className="grid gap-2 sm:grid-cols-[12rem_1fr]">
              <input aria-label={`Detail ${i + 1} label`} value={m.label} onChange={(e) => set({ label: e.target.value })} placeholder="Validity" className={fieldClass} />
              <input aria-label={`Detail ${i + 1} value`} value={m.value} onChange={(e) => set({ value: e.target.value })} placeholder="1 year" className={fieldClass} />
            </div>
          )}
        </Rows>
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" busy={busy}>
          {licence ? "Save licence" : "Add licence"}
        </Button>
        <Button variant="ghost" onClick={() => onDone("")}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function CategoryForm({ category, onDone }: { category?: Category; onDone: (message: string) => void }) {
  const save = useMutation(api.licensing.saveCategory);
  const [title, setTitle] = useState(category?.title ?? "");
  const [blurb, setBlurb] = useState(category?.blurb ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await save({ id: category?._id, title, blurb });
          onDone(category ? "Category saved." : "Category added.");
        } catch (err) {
          setError(errorText(err));
        } finally {
          setBusy(false);
        }
      }}
      className="grid w-full gap-4 rounded-2xl border border-border p-5"
    >
      <Field label="Category name" htmlFor="c-title">
        <input id="c-title" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} className={fieldClass} />
      </Field>
      <Field label="Description" htmlFor="c-blurb">
        <textarea id="c-blurb" rows={2} value={blurb} onChange={(e) => setBlurb(e.target.value)} className={textareaClass} />
      </Field>
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" busy={busy}>
          {category ? "Save category" : "Add category"}
        </Button>
        <Button variant="ghost" onClick={() => onDone("")}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export default function LicensingPage() {
  const admin = useAdmin();
  const categories = useQuery(api.licensing.listAll);
  const moveCategory = useMutation(api.licensing.moveCategory);
  const removeCategory = useMutation(api.licensing.removeCategory);
  const moveLicence = useMutation(api.licensing.moveLicence);
  const removeLicence = useMutation(api.licensing.removeLicence);
  const [editing, setEditing] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const done = (message: string) => {
    setEditing(null);
    setFlash(message ? { tone: "success", text: message } : null);
  };
  const fail = (err: unknown) => setFlash({ tone: "danger", text: errorText(err) });

  if (categories === undefined) return <Loading />;
  const total = categories.reduce((n, c) => n + c.licences.length, 0);

  return (
    <div className="space-y-10">
      <PageHeader
        label="Services"
        title="Licence fees"
        lead={`${total} licences in ${categories.length} categories, shown on the Licensing and Services pages. Categories with no licences are hidden from the public.`}
        actions={
          editing !== "cat:new" && (
            <Button variant="secondary" onClick={() => setEditing("cat:new")}>
              <Plus className="size-4" /> Add category
            </Button>
          )
        }
      />

      {flash && <Notice tone={flash.tone}>{flash.text}</Notice>}
      {editing === "cat:new" && <CategoryForm onDone={done} />}

      {categories.map((c, ci) => (
        <section key={c._id} className="space-y-3">
          {editing === `cat:${c._id}` ? (
            <CategoryForm category={c} onDone={done} />
          ) : (
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
              <div className="min-w-0 max-w-2xl">
                <h2 className="text-lg font-semibold tracking-tight">{c.title}</h2>
                <p className="text-sm text-muted-foreground">{c.blurb}</p>
              </div>
              <div className="flex items-center gap-1">
                <MoveButtons
                  label={c.title}
                  first={ci === 0}
                  last={ci === categories.length - 1}
                  onMove={(direction) => moveCategory({ id: c._id, direction }).catch(fail)}
                />
                <Button variant="small" onClick={() => setEditing(`cat:${c._id}`)}>
                  Edit
                </Button>
                <Button variant="small" onClick={() => setEditing(`new:${c._id}`)}>
                  <Plus className="size-3.5" /> Licence
                </Button>
                {admin.isSuperAdmin && (
                  <Button
                    variant="small"
                    className="text-destructive"
                    aria-label={`Delete category ${c.title}`}
                    onClick={() => {
                      if (!window.confirm(`Delete “${c.title}” and its ${c.licences.length} licences?`)) return;
                      removeCategory({ id: c._id }).then(() => done("Category deleted."), fail);
                    }}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </div>
            </div>
          )}

          {editing === `new:${c._id}` && <LicenceForm categories={categories} categoryId={c._id} onDone={done} />}

          <ol className="divide-y divide-border">
            {c.licences.map((l, li) =>
              editing === `lic:${l._id}` ? (
                <li key={l._id}>
                  <LicenceForm categories={categories} categoryId={c._id} licence={l} onDone={done} />
                </li>
              ) : (
                <li key={l._id} className="flex items-start gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{l.name}</p>
                    <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">{l.desc}</p>
                  </div>
                  <p className="shrink-0 pt-0.5 text-right font-mono text-sm">
                    {ngn(l.amount)}
                    {l.unit && <span className="block text-xs text-muted-foreground">{l.unit}</span>}
                  </p>
                  <div className="flex shrink-0 items-center gap-1">
                    <MoveButtons
                      label={l.name}
                      first={li === 0}
                      last={li === c.licences.length - 1}
                      onMove={(direction) => moveLicence({ id: l._id, direction }).catch(fail)}
                    />
                    <Button variant="small" onClick={() => setEditing(`lic:${l._id}`)} aria-label={`Edit ${l.name}`}>
                      <Pencil className="size-3.5" />
                    </Button>
                    {admin.isSuperAdmin && (
                      <Button
                        variant="small"
                        className="text-destructive"
                        aria-label={`Delete ${l.name}`}
                        onClick={() => {
                          if (!window.confirm(`Delete ${l.name}?`)) return;
                          removeLicence({ id: l._id }).then(() => done(`${l.name} deleted.`), fail);
                        }}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </li>
              ),
            )}
          </ol>
        </section>
      ))}
    </div>
  );
}
