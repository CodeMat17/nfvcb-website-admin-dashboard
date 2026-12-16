"use client";

import { useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import Link from "next/link";
import { ArrowRight, Pencil, Trash2, UploadCloud } from "lucide-react";
import { useAdmin } from "@/components/admin/admin-context";
import {
  Button,
  Empty,
  Field,
  Loading,
  Notice,
  PageHeader,
  PublishedPill,
  errorText,
  fieldClass,
} from "@/components/admin/kit";
import {
  parseApprovedMoviesWorkbook,
  type ParsedMovie,
} from "@/lib/parseApprovedMoviesExcel";
import { MonthYearPicker } from "@/components/month-year-picker";
import { format } from "date-fns";

type PostDoc = {
  _id: Id<"approvedMovies">;
  title: string;
  slug: string;
  month: string;
  author: string;
  date?: string;
  movieCount: number;
  published?: boolean;
};

function sanitizeText(value: string, maxLen: number): string {
  return value
    .replace(/<[^>]*>/g, "")
    .trim()
    .slice(0, maxLen);
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Parses a stored "MMMM yyyy" month string into a Date, or null. */
function parseMonth(month: string): Date | null {
  const m = month?.trim().match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (!m) return null;
  const idx = MONTH_NAMES.findIndex(
    (name) => name.toLowerCase() === m[1].toLowerCase()
  );
  if (idx === -1) return null;
  return new Date(Number(m[2]), idx, 1);
}

export default function ApprovedMoviesDashboardPage() {
  const admin = useAdmin();
  const posts = useQuery(api.approvedMovies.listPostsAll) as PostDoc[] | undefined;
  const [publishingId, setPublishingId] = useState<Id<"approvedMovies"> | null>(null);
  const bulkImport = useMutation(api.approvedMovies.bulkImport);
  const updatePost = useMutation(api.approvedMovies.updatePost);
  const removePost = useMutation(api.approvedMovies.removePost);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [monthDate, setMonthDate] = useState<Date | null>(null);
  const [author, setAuthor] = useState("FCC");
  const [parsedMovies, setParsedMovies] = useState<ParsedMovie[] | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  const [editingId, setEditingId] = useState<Id<"approvedMovies"> | null>(null);
  const [editMonthDate, setEditMonthDate] = useState<Date | null>(null);
  const [editAuthor, setEditAuthor] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<Id<"approvedMovies"> | null>(null);

  function resetUploadForm() {
    setMonthDate(null);
    setParsedMovies(null);
    setFileName(null);
    setWarnings([]);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setParsing(true);
    setFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const { movies, warnings: w } = parseApprovedMoviesWorkbook(buffer);
      setParsedMovies(movies);
      setWarnings(w);

      const monthGuess = file.name.match(
        /(January|February|March|April|May|June|July|August|September|October|November|December)\D*(\d{4})/i
      );
      if (monthGuess && !monthDate) {
        const idx = MONTH_NAMES.findIndex(
          (m) => m.toLowerCase() === monthGuess[1].toLowerCase()
        );
        if (idx !== -1) setMonthDate(new Date(Number(monthGuess[2]), idx, 1));
      }
    } catch {
      setError("Could not read this file. Please upload a valid .xlsx workbook.");
      setParsedMovies(null);
    } finally {
      setParsing(false);
    }
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const cleanAuthor = sanitizeText(author, 100) || "FCC";

    if (!monthDate) return setError("Month is required.");
    if (!parsedMovies || parsedMovies.length === 0)
      return setError("Please upload an Excel file with at least one movie row.");

    const cleanMonth = format(monthDate, "MMMM yyyy");

    setSubmitting(true);
    try {
      await bulkImport({
        month: cleanMonth,
        author: cleanAuthor,
        date: new Date().toISOString().slice(0, 10),
        movies: parsedMovies,
      });
      setSuccess(`Imported ${parsedMovies.length} movies for ${cleanMonth}.`);
      resetUploadForm();
      setShowUpload(false);
    } catch (err: unknown) {
      setError(errorText(err));
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(post: PostDoc) {
    setEditingId(post._id);
    setEditMonthDate(parseMonth(post.month));
    setEditAuthor(post.author ?? "");
    setError(null);
    setSuccess(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditMonthDate(null);
    setEditAuthor("");
  }

  async function saveEdit(id: Id<"approvedMovies">) {
    if (!editMonthDate) return setError("Month is required.");
    setSavingEdit(true);
    setError(null);
    try {
      await updatePost({
        id,
        month: format(editMonthDate, "MMMM yyyy"),
        author: sanitizeText(editAuthor, 100) || "FCC",
      });
      setSuccess("Post updated.");
      cancelEdit();
    } catch (err: unknown) {
      setError(errorText(err));
    } finally {
      setSavingEdit(false);
    }
  }

  async function togglePublished(post: PostDoc) {
    const next = post.published === false;
    setPublishingId(post._id);
    setError(null);
    setSuccess(null);
    try {
      await updatePost({ id: post._id, published: next });
      setSuccess(next ? `${post.title} is live.` : `${post.title} is hidden from the website.`);
    } catch (err: unknown) {
      setError(errorText(err));
    } finally {
      setPublishingId(null);
    }
  }

  async function handleDelete(id: Id<"approvedMovies">) {
    if (!window.confirm("Delete this batch and all its movies? This cannot be undone.")) return;
    setDeletingId(id);
    try {
      await removePost({ id });
      setSuccess("Batch deleted.");
    } catch (err: unknown) {
      setError(errorText(err));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-10">
      <PageHeader
        label="Content"
        title="Approved films"
        lead="Each month's list of films the Board has classified, imported from the FCC's Excel sheet."
        actions={
          !showUpload && (
            <Button
              onClick={() => {
                resetUploadForm();
                setShowUpload(true);
              }}
            >
              <UploadCloud className="size-4" /> Import a month
            </Button>
          )
        }
      />

      {error && !showUpload && <Notice tone="danger">{error}</Notice>}
      {success && !showUpload && <Notice tone="success">{success}</Notice>}

      {showUpload && (
        <form onSubmit={handleImport} noValidate className="rounded-2xl border border-border p-6 sm:p-8">
          <h2 className="text-lg font-semibold tracking-tight">Import a month&apos;s list</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload the Excel workbook. Each row becomes a film; you can correct individual films afterwards.
          </p>
          <div className="mt-6 grid gap-5">
            <Field label="Excel file (.xlsx)">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFile}
                className="block w-full text-sm text-muted-foreground file:mr-3 file:h-9 file:rounded-full file:border-0 file:bg-foreground file:px-4 file:text-sm file:font-medium file:text-background"
              />
              {parsing && <p className="text-xs text-muted-foreground">Reading {fileName}…</p>}
              {parsedMovies && !parsing && (
                <p className="text-xs text-primary">
                  Found {parsedMovies.length} films in {fileName}.
                </p>
              )}
              {warnings.map((w) => (
                <p key={w} className="text-xs text-gold">
                  {w}
                </p>
              ))}
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Month">
                <MonthYearPicker value={monthDate} onChange={setMonthDate} />
              </Field>
              <Field label="Published by">
                <input
                  value={author}
                  onChange={(e) => setAuthor(e.target.value.slice(0, 100))}
                  placeholder="FCC"
                  className={fieldClass}
                />
              </Field>
            </div>
            {error && <Notice tone="danger">{error}</Notice>}
            <div className="flex gap-2">
              <Button type="submit" busy={submitting} disabled={parsing || !parsedMovies}>
                <UploadCloud className="size-4" /> Import and publish
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  resetUploadForm();
                  setShowUpload(false);
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        </form>
      )}

      {posts === undefined ? (
        <Loading />
      ) : posts.length === 0 ? (
        <Empty title="No lists yet">Import a month&apos;s Excel sheet to publish its approved films.</Empty>
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {posts.map((post) =>
            editingId === post._id ? (
              <li key={post._id} className="grid gap-4 py-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Month">
                    <MonthYearPicker value={editMonthDate} onChange={setEditMonthDate} />
                  </Field>
                  <Field label="Published by">
                    <input
                      value={editAuthor}
                      onChange={(e) => setEditAuthor(e.target.value.slice(0, 100))}
                      placeholder="FCC"
                      className={fieldClass}
                    />
                  </Field>
                </div>
                <p className="text-xs text-muted-foreground">
                  The title and web address become “Approved Movies - {editMonthDate ? format(editMonthDate, "MMMM yyyy") : "…"}”.
                </p>
                <div className="flex gap-2">
                  <Button busy={savingEdit} onClick={() => saveEdit(post._id)}>
                    Save
                  </Button>
                  <Button variant="ghost" onClick={cancelEdit} disabled={savingEdit}>
                    Cancel
                  </Button>
                </div>
              </li>
            ) : (
              <li key={post._id} className="flex flex-wrap items-center gap-4 py-4 sm:flex-nowrap">
                <Link href={`/dashboard/approved-movies/${post._id}`} className="group min-w-0 flex-1">
                  <p className="truncate font-medium group-hover:text-primary">{post.month}</p>
                  <p className="text-sm text-muted-foreground">
                    {post.movieCount} films · published by {post.author}
                  </p>
                </Link>
                <PublishedPill published={post.published !== false} />
                <div className="flex shrink-0 gap-1">
                  <Button variant="small" busy={publishingId === post._id} onClick={() => togglePublished(post)}>
                    {post.published === false ? "Publish" : "Hide"}
                  </Button>
                  <Button variant="small" onClick={() => startEdit(post)} aria-label={`Rename ${post.title}`}>
                    <Pencil className="size-3.5" />
                  </Button>
                  {admin.isSuperAdmin && (
                    <Button
                      variant="small"
                      className="text-destructive"
                      busy={deletingId === post._id}
                      onClick={() => handleDelete(post._id)}
                      aria-label={`Delete ${post.title}`}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                  <Link
                    href={`/dashboard/approved-movies/${post._id}`}
                    className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-medium hover:bg-foreground/[0.05]"
                  >
                    Films <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}
