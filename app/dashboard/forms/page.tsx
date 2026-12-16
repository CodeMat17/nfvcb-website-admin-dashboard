"use client";

import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ExternalLink, FileText, Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdmin } from "@/components/admin/admin-context";
import {
  Button,
  Field,
  Loading,
  Notice,
  PageHeader,
  PublishSwitch,
  PublishedPill,
  errorText,
  fieldClass,
} from "@/components/admin/kit";
import { MoveButtons } from "@/components/admin/rows";

type Form = FunctionReturnType<typeof api.forms.listAll>[number];

const MAX_BYTES = 15 * 1024 * 1024;
const fileSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** Groups forms by category, in the order the categories first appear. */
function group(forms: Form[]) {
  const groups: { category: string; forms: Form[] }[] = [];
  for (const f of forms) {
    let g = groups.find((x) => x.category === f.category);
    if (!g) groups.push((g = { category: f.category, forms: [] }));
    g.forms.push(f);
  }
  return groups;
}

function FormEditor({
  form,
  category,
  categories,
  onDone,
}: {
  form?: Form;
  category?: string;
  categories: string[];
  onDone: (message: string) => void;
}) {
  const generateUploadUrl = useMutation(api.forms.generateUploadUrl);
  const save = useMutation(api.forms.save);
  const [title, setTitle] = useState(form?.title ?? "");
  const [cat, setCat] = useState(form?.category ?? category ?? "");
  const [published, setPublished] = useState(form?.published ?? true);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<"uploading" | "saving" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  function pick(f: File | undefined) {
    setError(null);
    if (!f) return;
    if (f.type !== "application/pdf") return setError("Choose a PDF file.");
    if (f.size > MAX_BYTES) return setError("PDFs must be under 15 MB.");
    setFile(f);
    if (!title.trim()) setTitle(f.name.replace(/\.pdf$/i, "").replace(/[-_]+/g, " "));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form && !file) return setError("Choose the PDF to upload.");
    setError(null);
    try {
      let storageId: Id<"_storage"> | undefined;
      if (file) {
        setBusy("uploading");
        const url = await generateUploadUrl();
        const res = await fetch(url, { method: "POST", headers: { "Content-Type": file.type }, body: file });
        if (!res.ok) throw new Error("The upload failed. Check your connection and try again.");
        storageId = ((await res.json()) as { storageId: Id<"_storage"> }).storageId;
      }
      setBusy("saving");
      await save({ id: form?._id, category: cat, title, published, file: storageId });
      onDone(form ? `Saved “${title}”.` : `Added “${title}”.`);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="my-3 grid gap-5 rounded-2xl border border-border bg-surface/50 p-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Title" htmlFor="f-title">
          <input id="f-title" value={title} onChange={(e) => setTitle(e.target.value)} className={fieldClass} />
        </Field>
        <Field label="Category" htmlFor="f-cat" hint="Pick one or type a new category.">
          <input id="f-cat" list="form-categories" value={cat} onChange={(e) => setCat(e.target.value)} className={fieldClass} />
          <datalist id="form-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
      </div>

      <div className="grid gap-2">
        <p className="text-sm font-medium">PDF file</p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={input}
            type="file"
            accept="application/pdf"
            className="sr-only"
            onChange={(e) => pick(e.target.files?.[0])}
            aria-label="Choose a PDF"
          />
          <Button variant="secondary" onClick={() => input.current?.click()}>
            <Upload className="size-4" /> {file || form ? "Replace PDF" : "Choose PDF"}
          </Button>
          {file ? (
            <span className="flex items-center gap-2 text-sm">
              <FileText className="size-4 text-primary" /> {file.name}
              <span className="text-muted-foreground">{fileSize(file.size)}</span>
              <button
                type="button"
                aria-label="Clear the chosen file"
                onClick={() => {
                  setFile(null);
                  if (input.current) input.current.value = "";
                }}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </span>
          ) : (
            form?.url && (
              <a href={form.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                Current file <ExternalLink className="size-3.5" />
              </a>
            )
          )}
        </div>
        <p className="text-xs text-muted-foreground">PDF only, up to 15 MB.</p>
      </div>

      <PublishSwitch published={published} onChange={setPublished} />
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" busy={busy !== null}>
          {busy === "uploading" ? "Uploading…" : form ? "Save form" : "Add form"}
        </Button>
        <Button variant="ghost" onClick={() => onDone("")} disabled={busy !== null}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export default function FormsPage() {
  const admin = useAdmin();
  const forms = useQuery(api.forms.listAll);
  const move = useMutation(api.forms.move);
  const moveCategory = useMutation(api.forms.moveCategory);
  const setPublished = useMutation(api.forms.setPublished);
  const remove = useMutation(api.forms.remove);
  const [editing, setEditing] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const done = (message: string) => {
    setEditing(null);
    setFlash(message ? { tone: "success", text: message } : null);
  };
  const fail = (err: unknown) => setFlash({ tone: "danger", text: errorText(err) });

  if (forms === undefined) return <Loading />;
  const groups = group(forms);
  const categories = groups.map((g) => g.category);

  return (
    <div className="space-y-10">
      <PageHeader
        label="Services"
        title="Forms & downloads"
        lead={`${forms.length} documents in ${groups.length} categories, listed on the Forms page.`}
        actions={
          editing !== "new" && (
            <Button onClick={() => setEditing("new")}>
              <Plus className="size-4" /> Add form
            </Button>
          )
        }
      />

      {flash && <Notice tone={flash.tone}>{flash.text}</Notice>}
      {editing === "new" && <FormEditor categories={categories} onDone={done} />}

      {groups.map((g, gi) => (
        <section key={g.category} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <h2 className="text-lg font-semibold tracking-tight">
              {g.category} <span className="text-sm font-normal text-muted-foreground">{g.forms.length}</span>
            </h2>
            <div className="flex items-center gap-1">
              <MoveButtons
                label={g.category}
                first={gi === 0}
                last={gi === groups.length - 1}
                onMove={(direction) => moveCategory({ category: g.category, direction }).catch(fail)}
              />
              <Button variant="small" onClick={() => setEditing(`new:${g.category}`)}>
                <Plus className="size-3.5" /> Form
              </Button>
            </div>
          </div>

          {editing === `new:${g.category}` && <FormEditor category={g.category} categories={categories} onDone={done} />}

          <ol className="divide-y divide-border">
            {g.forms.map((f, fi) =>
              editing === f._id ? (
                <li key={f._id}>
                  <FormEditor form={f} categories={categories} onDone={done} />
                </li>
              ) : (
                <li key={f._id} className="flex items-center gap-3 py-3">
                  <FileText className="size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{f.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {f.size ? fileSize(f.size) : f.path ? "Carried over from the old site" : ""}
                      {f.url && (
                        <>
                          {" · "}
                          <a href={f.url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                            Open
                          </a>
                        </>
                      )}
                    </p>
                  </div>
                  {!f.published && <PublishedPill published={false} />}
                  <div className="flex shrink-0 items-center gap-1">
                    <MoveButtons
                      label={f.title}
                      first={fi === 0}
                      last={fi === g.forms.length - 1}
                      onMove={(direction) => move({ id: f._id, direction }).catch(fail)}
                    />
                    <Button variant="small" onClick={() => setPublished({ id: f._id, published: !f.published }).catch(fail)}>
                      {f.published ? "Hide" : "Publish"}
                    </Button>
                    <Button variant="small" onClick={() => setEditing(f._id)} aria-label={`Edit ${f.title}`}>
                      <Pencil className="size-3.5" />
                    </Button>
                    {admin.isSuperAdmin && (
                      <Button
                        variant="small"
                        className="text-destructive"
                        aria-label={`Delete ${f.title}`}
                        onClick={() => {
                          if (!window.confirm(`Delete “${f.title}”? The PDF is removed too.`)) return;
                          remove({ id: f._id }).then(() => done("Form deleted."), fail);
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
