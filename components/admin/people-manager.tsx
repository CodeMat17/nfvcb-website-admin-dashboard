"use client";

import Image from "next/image";
import { useRef, useState, type FormEvent } from "react";
import imageCompression from "browser-image-compression";
import { ImagePlus, Pencil, Plus, Trash2, UserRound, X } from "lucide-react";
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
import { cn } from "@/lib/utils";

/*
 * One editor for every list of people on the site (management staff,
 * supervisory leadership): a ranked list with photo, text fields and a
 * publish switch. Each page supplies the fields and the Convex calls.
 */

export type PersonRow = {
  _id: string;
  name: string;
  imageUrl: string | null;
  seniority?: number;
  published?: boolean;
} & Record<string, unknown>;

export type PersonField = { key: string; label: string; placeholder?: string; max: number };

export type PersonValues = Record<string, string> & { name: string };

const MAX_IMAGE_KB = 30;
const clean = (value: string, max: number) =>
  value
    .replace(/<[^>]*>/g, "")
    .replace(/&[a-z]+;/gi, " ")
    .trim()
    .slice(0, max);

export function PeopleManager({
  label,
  title,
  lead,
  noun,
  rows,
  fields,
  subtitle,
  save,
  setPublished,
  remove,
  upload,
}: {
  label: string;
  title: string;
  lead: string;
  /** Singular, lower case: "staff member", "leader". */
  noun: string;
  rows: PersonRow[] | undefined;
  /** Text fields after the name. */
  fields: PersonField[];
  subtitle: (row: PersonRow) => string;
  save: (input: {
    id?: string;
    values: PersonValues;
    seniority: number;
    published: boolean;
    imagePublicId?: string;
  }) => Promise<unknown>;
  setPublished: (id: string, published: boolean) => Promise<unknown>;
  remove: (id: string) => Promise<unknown>;
  upload: (file: Blob) => Promise<string>;
}) {
  const admin = useAdmin();
  const allFields: PersonField[] = [{ key: "name", label: "Full name", max: 150 }, ...fields];
  const empty = Object.fromEntries(allFields.map((f) => [f.key, ""])) as PersonValues;

  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [values, setValues] = useState<PersonValues>(empty);
  const [seniority, setSeniority] = useState("");
  const [published, setPub] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function open(row?: PersonRow) {
    setEditing(row ? row._id : "new");
    setValues(
      row
        ? (Object.fromEntries(allFields.map((f) => [f.key, String(row[f.key] ?? "")])) as PersonValues)
        : empty,
    );
    setSeniority(row?.seniority != null ? String(row.seniority) : rows ? String(rows.length + 1) : "");
    setPub(row ? row.published !== false : true);
    setFile(null);
    setPreview(row?.imageUrl ?? null);
    setError(null);
    setFlash(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function close() {
    if (file && preview) URL.revokeObjectURL(preview);
    setEditing(null);
    setError(null);
  }

  async function pickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    if (fileRef.current) fileRef.current.value = "";
    if (!picked) return;
    if (!picked.type.startsWith("image/")) {
      setError("Choose an image file.");
      return;
    }
    setCompressing(true);
    setError(null);
    try {
      const compressed = await imageCompression(picked, {
        maxSizeMB: MAX_IMAGE_KB / 1024,
        maxWidthOrHeight: 400,
        useWebWorker: true,
        fileType: "image/webp",
      });
      if (file && preview) URL.revokeObjectURL(preview);
      setFile(compressed);
      setPreview(URL.createObjectURL(compressed));
    } catch {
      setError("That image couldn't be compressed. Try another.");
    } finally {
      setCompressing(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const cleaned = Object.fromEntries(allFields.map((f) => [f.key, clean(values[f.key] ?? "", f.max)])) as PersonValues;
    const missing = allFields.find((f) => !cleaned[f.key]);
    if (missing) return setError(`${missing.label} is required.`);
    const rank = Number(seniority);
    if (!Number.isInteger(rank) || rank < 1) return setError("Position must be a whole number, 1 or more.");

    setBusy(true);
    setError(null);
    try {
      const imagePublicId = file ? await upload(file) : undefined;
      await save({ id: editing === "new" ? undefined : editing!, values: cleaned, seniority: rank, published, imagePublicId });
      setFlash(editing === "new" ? `Added ${cleaned.name}.` : `Saved ${cleaned.name}.`);
      close();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function rowAction(id: string, fn: () => Promise<unknown>, done?: string) {
    setRowBusy(id);
    setFlash(null);
    try {
      await fn();
      if (done) setFlash(done);
    } catch (err) {
      setFlash(errorText(err));
    } finally {
      setRowBusy(null);
    }
  }

  return (
    <div className="space-y-10">
      <PageHeader
        label={label}
        title={title}
        lead={lead}
        actions={
          editing === null && (
            <Button onClick={() => open()}>
              <Plus className="size-4" />
              Add {noun}
            </Button>
          )
        }
      />

      {flash && editing === null && <Notice tone="success">{flash}</Notice>}

      {editing !== null && (
        <form onSubmit={submit} noValidate className="rounded-2xl border border-border p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-lg font-semibold tracking-tight">
              {editing === "new" ? `Add ${noun}` : `Edit ${values.name || noun}`}
            </h2>
            <button type="button" onClick={close} aria-label="Close" className="text-muted-foreground hover:text-foreground">
              <X className="size-5" />
            </button>
          </div>

          <div className="mt-6 grid gap-8 md:grid-cols-[10rem_1fr]">
            <div className="grid content-start gap-3">
              <div className="relative aspect-square w-40 overflow-hidden rounded-2xl border border-border bg-surface">
                {preview ? (
                  <Image src={preview} alt="" fill unoptimized className="object-cover" />
                ) : (
                  <UserRound className="absolute inset-0 m-auto size-10 text-muted-foreground/50" />
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickImage} />
              <Button variant="small" busy={compressing} onClick={() => fileRef.current?.click()} className="w-fit">
                <ImagePlus className="size-3.5" />
                {preview ? "Change photo" : "Add photo"}
              </Button>
              <p className="text-xs text-muted-foreground">Square works best. Saved as WebP, under {MAX_IMAGE_KB} KB.</p>
            </div>

            <div className="grid content-start gap-5">
              <div className="grid gap-5 sm:grid-cols-2">
                {allFields.map((f) => (
                  <Field key={f.key} label={f.label} htmlFor={`f-${f.key}`}>
                    <input
                      id={`f-${f.key}`}
                      value={values[f.key] ?? ""}
                      maxLength={f.max}
                      placeholder={f.placeholder}
                      onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                      className={fieldClass}
                    />
                  </Field>
                ))}
                <Field label="Position in list" htmlFor="f-rank" hint="1 is listed first.">
                  <input
                    id="f-rank"
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    value={seniority}
                    onChange={(e) => setSeniority(e.target.value)}
                    className={cn(fieldClass, "max-w-32")}
                  />
                </Field>
              </div>
              <PublishSwitch published={published} onChange={setPub} />
              {error && <Notice tone="danger">{error}</Notice>}
              <div className="flex gap-2">
                <Button type="submit" busy={busy} disabled={compressing}>
                  {editing === "new" ? `Add ${noun}` : "Save changes"}
                </Button>
                <Button variant="ghost" onClick={close}>
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        </form>
      )}

      {rows === undefined ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty title={`No ${noun}s yet`} action={<Button onClick={() => open()}>Add {noun}</Button>} />
      ) : (
        <ol className="divide-y divide-border border-y border-border">
          {rows.map((row) => {
            const live = row.published !== false;
            return (
              <li
                key={row._id}
                className={cn("flex flex-wrap items-center gap-4 py-4 sm:flex-nowrap", editing === row._id && "opacity-50")}
              >
                <span className="w-6 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{row.seniority ?? "–"}</span>
                <div className="relative size-12 shrink-0 overflow-hidden rounded-full border border-border bg-surface">
                  {row.imageUrl ? (
                    <Image src={row.imageUrl} alt="" fill unoptimized className="object-cover" />
                  ) : (
                    <UserRound className="absolute inset-0 m-auto size-5 text-muted-foreground/60" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{row.name}</p>
                  <p className="truncate text-sm text-muted-foreground">{subtitle(row)}</p>
                </div>
                <PublishedPill published={live} />
                <div className="flex shrink-0 gap-1">
                  <Button
                    variant="small"
                    busy={rowBusy === row._id}
                    onClick={() =>
                      rowAction(row._id, () => setPublished(row._id, !live), live ? `${row.name} is hidden.` : `${row.name} is live.`)
                    }
                  >
                    {live ? "Hide" : "Publish"}
                  </Button>
                  <Button variant="small" onClick={() => open(row)} aria-label={`Edit ${row.name}`}>
                    <Pencil className="size-3.5" />
                    Edit
                  </Button>
                  {admin.isSuperAdmin && (
                    <Button
                      variant="small"
                      className="text-destructive"
                      aria-label={`Delete ${row.name}`}
                      onClick={() => {
                        if (!window.confirm(`Delete ${row.name}? This can't be undone. To take them off the site for now, use Hide.`)) return;
                        rowAction(row._id, () => remove(row._id), `${row.name} deleted.`);
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
