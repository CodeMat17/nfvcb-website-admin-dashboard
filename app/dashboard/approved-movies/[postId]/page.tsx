"use client";

import { use, useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NfvcbPickPanel } from "@/components/nfvcb-pick-panel";
import { Pencil, Plus, Search, Star, Trash2, X } from "lucide-react";
import { useAdmin } from "@/components/admin/admin-context";
import {
  Button,
  Empty,
  Loading,
  Notice,
  PageHeader,
  PublishSwitch,
  errorText,
  fieldClass,
} from "@/components/admin/kit";
import { cn } from "@/lib/utils";

type ItemDoc = {
  _id: Id<"approvedMovieItems">;
  title: string;
  duration: string;
  producer: string;
  director: string;
  majorCast: string;
  rating: string;
  previewLocation: string;
  language: string;
  consumerAdvice: string;
  dateOfApproval: string;
  productionCompany: string;
  featured?: boolean;
  trailerUrl?: string;
  juryNote?: string;
  order: number;
};

/** Ratings the public site knows how to colour — keep in sync with ratingColor. */
const RATINGS = ["G", "PG", "12", "12A", "15", "18"] as const;

type FieldKind = "text" | "select" | "textarea";

const FIELDS: { key: string; label: string; kind: FieldKind }[] = [
  { key: "title", label: "Title", kind: "text" },
  { key: "duration", label: "Duration", kind: "text" },
  { key: "rating", label: "Rating", kind: "select" },
  { key: "producer", label: "Producer", kind: "text" },
  { key: "director", label: "Director", kind: "text" },
  { key: "majorCast", label: "Major Cast", kind: "text" },
  { key: "previewLocation", label: "Preview Location", kind: "text" },
  { key: "language", label: "Language", kind: "text" },
  { key: "consumerAdvice", label: "Consumer Advice", kind: "text" },
  { key: "dateOfApproval", label: "Date of Approval", kind: "text" },
  { key: "productionCompany", label: "Production Company", kind: "text" },
  { key: "trailerUrl", label: "Trailer URL", kind: "text" },
  { key: "juryNote", label: "Why the Board recommends it (NFVCB Pick note)", kind: "textarea" },
];

/** Fields that must be non-empty before a film can be created. */
const REQUIRED_KEYS = [
  "title",
  "duration",
  "rating",
  "producer",
  "director",
  "majorCast",
  "previewLocation",
  "language",
  "consumerAdvice",
  "dateOfApproval",
  "productionCompany",
];

const EMPTY_FORM: Record<string, string> = Object.fromEntries(
  FIELDS.map((f) => [f.key, ""])
);

/** Rating hues, as on the public site's classification symbols. */
const RATING_TONE: Record<string, number> = { G: 150, PG: 230, "12": 95, "12A": 65, "15": 35, "18": 20 };
function RatingBadge({ rating }: { rating: string }) {
  const tone = RATING_TONE[rating];
  return (
    <span
      className="inline-flex h-6 min-w-9 shrink-0 items-center justify-center rounded-md border px-1.5 text-xs font-bold"
      style={
        tone != null
          ? {
              color: `oklch(var(--rating-l) 0.14 ${tone})`,
              background: `oklch(var(--rating-l) 0.14 ${tone} / var(--rating-bg-a))`,
              borderColor: `oklch(var(--rating-l) 0.14 ${tone} / var(--rating-border-a))`,
            }
          : undefined
      }
    >
      {rating}
    </span>
  );
}

function sanitizeText(value: string, maxLen: number): string {
  return value.replace(/<[^>]*>/g, "").trim().slice(0, maxLen);
}

export default function ApprovedMoviesPostPage({
  params,
}: {
  params: Promise<{ postId: Id<"approvedMovies"> }>;
}) {
  const { postId } = use(params);

  const admin = useAdmin();
  const post = useQuery(api.approvedMovies.getPost, { id: postId });
  const updatePost = useMutation(api.approvedMovies.updatePost);
  const [publishing, setPublishing] = useState(false);
  const items = useQuery(api.approvedMovies.listItems, { postId }) as ItemDoc[] | undefined;
  const createItem = useMutation(api.approvedMovies.createItem);
  const updateItem = useMutation(api.approvedMovies.updateItem);
  const removeItem = useMutation(api.approvedMovies.removeItem);

  const [editingId, setEditingId] = useState<Id<"approvedMovieItems"> | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [featured, setFeatured] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<Id<"approvedMovieItems"> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState<Record<string, string>>(EMPTY_FORM);
  const [addFeatured, setAddFeatured] = useState(false);
  const [adding, setAdding] = useState(false);

  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    if (!items) return undefined;
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      [
        item.title,
        item.director,
        item.producer,
        item.productionCompany,
        item.majorCast,
        item.language,
        item.rating,
        item.dateOfApproval,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [items, search]);

  function startEdit(item: ItemDoc) {
    setEditingId(item._id);
    setShowAdd(false);
    setForm({
      title: item.title,
      duration: item.duration,
      rating: item.rating,
      producer: item.producer,
      director: item.director,
      majorCast: item.majorCast,
      previewLocation: item.previewLocation,
      language: item.language,
      consumerAdvice: item.consumerAdvice,
      dateOfApproval: item.dateOfApproval,
      productionCompany: item.productionCompany,
      trailerUrl: item.trailerUrl ?? "",
      juryNote: item.juryNote ?? "",
    });
    setFeatured(item.featured ?? false);
    setError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setForm({});
    setFeatured(false);
  }

  async function saveEdit(id: Id<"approvedMovieItems">) {
    const missing = REQUIRED_KEYS.filter((k) => !form[k]?.trim());
    if (missing.length > 0) {
      return setError(
        `${FIELDS.filter((f) => missing.includes(f.key)).map((f) => f.label).join(", ")} cannot be empty.`
      );
    }

    setSaving(true);
    setError(null);
    try {
      const clean = Object.fromEntries(
        FIELDS.map(({ key }) => [key, sanitizeText(form[key] ?? "", 2000)])
      );
      await updateItem({
        id,
        ...clean,
        featured,
        trailerUrl: clean.trailerUrl || undefined,
        juryNote: clean.juryNote || undefined,
      });
      cancelEdit();
    } catch (err: unknown) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const missing = REQUIRED_KEYS.filter((k) => !addForm[k]?.trim());
    if (missing.length > 0) {
      return setError(
        `${FIELDS.filter((f) => missing.includes(f.key)).map((f) => f.label).join(", ")} ${
          missing.length === 1 ? "is" : "are"
        } required.`
      );
    }

    setAdding(true);
    setError(null);
    try {
      const clean = Object.fromEntries(
        FIELDS.map(({ key }) => [key, sanitizeText(addForm[key] ?? "", 2000)])
      ) as Record<string, string>;

      // Append after the current last film so ordering stays stable.
      const nextOrder = items?.length
        ? Math.max(...items.map((i) => i.order)) + 1
        : 0;

      await createItem({
        postId,
        title: clean.title,
        duration: clean.duration,
        producer: clean.producer,
        director: clean.director,
        majorCast: clean.majorCast,
        rating: clean.rating,
        previewLocation: clean.previewLocation,
        language: clean.language,
        consumerAdvice: clean.consumerAdvice,
        dateOfApproval: clean.dateOfApproval,
        productionCompany: clean.productionCompany,
        featured: addFeatured,
        trailerUrl: clean.trailerUrl || undefined,
        juryNote: clean.juryNote || undefined,
        order: nextOrder,
      });
      setAddForm(EMPTY_FORM);
      setAddFeatured(false);
      setShowAdd(false);
    } catch (err: unknown) {
      setError(errorText(err));
    } finally {
      setAdding(false);
    }
  }

  async function handleDelete(id: Id<"approvedMovieItems">) {
    if (!window.confirm("Remove this film from the batch?")) return;
    setDeletingId(id);
    try {
      await removeItem({ id });
    } catch (err: unknown) {
      setError(errorText(err));
    } finally {
      setDeletingId(null);
    }
  }

  /** Shared field renderer for both the add and edit forms. */
  function renderFields(
    values: Record<string, string>,
    setValues: (updater: (f: Record<string, string>) => Record<string, string>) => void,
    isFeatured: boolean,
    setIsFeatured: (v: boolean) => void,
    idPrefix: string
  ) {
    return (
      <>
        {FIELDS.map(({ key, label, kind }) => (
          <div key={key} className={cn("grid gap-1.5", kind === "textarea" && "sm:col-span-2")}>
            <label htmlFor={`${idPrefix}-${key}`} className="text-sm font-medium">
              {label}
              {REQUIRED_KEYS.includes(key) && <span className="text-destructive"> *</span>}
            </label>

            {kind === "select" ? (
              <Select
                value={values[key] || undefined}
                onValueChange={(v) => setValues((f) => ({ ...f, [key]: v }))}
              >
                <SelectTrigger id={`${idPrefix}-${key}`} className="h-10 w-full">
                  <SelectValue placeholder="Select a rating" />
                </SelectTrigger>
                <SelectContent>
                  {/* An imported rating outside the known set is kept as an
                      option so editing another field can't silently drop it. */}
                  {(values[key] && !RATINGS.includes(values[key] as (typeof RATINGS)[number])
                    ? [values[key], ...RATINGS]
                    : [...RATINGS]
                  ).map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : kind === "textarea" ? (
              <textarea
                id={`${idPrefix}-${key}`}
                rows={3}
                value={values[key] ?? ""}
                onChange={(e) => setValues((f) => ({ ...f, [key]: e.target.value }))}
                className={cn(fieldClass, "h-auto py-2")}
              />
            ) : (
              <input
                className={fieldClass}
                id={`${idPrefix}-${key}`}
                value={values[key] ?? ""}
                onChange={(e) => setValues((f) => ({ ...f, [key]: e.target.value }))}
                placeholder={key === "trailerUrl" ? "https://…" : undefined}
              />
            )}
          </div>
        ))}

        <label className="flex cursor-pointer items-center gap-2.5 sm:col-span-2">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(e) => setIsFeatured(e.target.checked)}
            className="size-4 accent-[var(--primary)]"
          />
          <span className="text-sm">Featured film (highlighted on the public list)</span>
        </label>
      </>
    );
  }

  const live = post ? post.published !== false : true;

  return (
    <div className="space-y-10">
      <PageHeader
        back={{ href: "/dashboard/approved-movies", label: "Approved films" }}
        label="Approved films"
        title={post?.month ?? post?.title ?? "Approved films"}
        lead={items ? `${items.length} films.` : undefined}
        actions={
          <>
            {post && (
              <PublishSwitch
                published={live}
                busy={publishing}
                onChange={async (next) => {
                  setPublishing(true);
                  setError(null);
                  try {
                    await updatePost({ id: postId, published: next });
                  } catch (err) {
                    setError(errorText(err));
                  } finally {
                    setPublishing(false);
                  }
                }}
              />
            )}
            {!showAdd && (
              <Button
                onClick={() => {
                  setAddForm(EMPTY_FORM);
                  setAddFeatured(false);
                  setShowAdd(true);
                  setEditingId(null);
                  setError(null);
                }}
              >
                <Plus className="size-4" /> Add film
              </Button>
            )}
          </>
        }
      />

      {error && <Notice tone="danger">{error}</Notice>}

      {items !== undefined && items.length > 0 && <NfvcbPickPanel postId={postId} films={items} />}

      {showAdd && (
        <form onSubmit={handleAdd} noValidate className="rounded-2xl border border-border p-6 sm:p-8">
          <h2 className="text-lg font-semibold tracking-tight">Add a film to this list</h2>
          <div className="mt-6 grid gap-x-5 gap-y-4 sm:grid-cols-2">
            {renderFields(addForm, setAddForm, addFeatured, setAddFeatured, "add")}
          </div>
          <div className="mt-6 flex gap-2">
            <Button type="submit" busy={adding}>
              Add film
            </Button>
            <Button
              variant="ghost"
              disabled={adding}
              onClick={() => {
                setShowAdd(false);
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {items === undefined ? (
        <Loading />
      ) : items.length === 0 ? (
        !showAdd && <Empty title="No films in this list">Add films one by one, or delete the list and import the Excel sheet again.</Empty>
      ) : (
        <section className="space-y-4">
          <div className="relative max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, director, producer, cast, company…"
              aria-label="Search films"
              className={cn(fieldClass, "rounded-full pl-9 pr-9")}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
          {search && filtered !== undefined && (
            <p className="text-xs text-muted-foreground">
              {filtered.length} of {items.length} films match “{search}”.
            </p>
          )}

          <ul className="divide-y divide-border border-y border-border">
            {filtered?.map((item) =>
              editingId === item._id ? (
                <li key={item._id} className="py-6">
                  <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                    {renderFields(form, setForm, featured, setFeatured, String(item._id))}
                  </div>
                  <div className="mt-5 flex gap-2">
                    <Button busy={saving} onClick={() => saveEdit(item._id)}>
                      Save film
                    </Button>
                    <Button variant="ghost" onClick={cancelEdit} disabled={saving}>
                      Cancel
                    </Button>
                  </div>
                </li>
              ) : (
                <li key={item._id} className="flex items-start gap-4 py-4">
                  <RatingBadge rating={item.rating} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 font-medium">
                      {item.featured && <Star className="size-3.5 shrink-0 fill-gold text-gold" aria-label="Featured" />}
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {[item.productionCompany, item.director && `dir. ${item.director}`, item.duration, item.language]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Approved {item.dateOfApproval}
                      {item.trailerUrl && (
                        <>
                          {" · "}
                          <a href={item.trailerUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                            Trailer
                          </a>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button variant="small" onClick={() => startEdit(item)} aria-label={`Edit ${item.title}`}>
                      <Pencil className="size-3.5" />
                    </Button>
                    {admin.isSuperAdmin && (
                      <Button
                        variant="small"
                        className="text-destructive"
                        busy={deletingId === item._id}
                        onClick={() => handleDelete(item._id)}
                        aria-label={`Delete ${item.title}`}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </li>
              ),
            )}
          </ul>
          {filtered?.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">No films match “{search}”.</p>}
        </section>
      )}
    </div>
  );
}
