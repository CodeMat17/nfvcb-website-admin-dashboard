"use client";

import { useEffect, useRef, useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import imageCompression from "browser-image-compression";
import { Award, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { useAdmin } from "@/components/admin/admin-context";
import { Button, Notice, PublishSwitch, PublishedPill, errorText, fieldClass } from "@/components/admin/kit";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const NOTE_MAX = 600;

type Film = { _id: Id<"approvedMovieItems">; title: string; rating: string };

/**
 * Chooses this batch's NFVCB Pick: one film, its poster, and a short note.
 * The homepage shows the published pick from the most recent batch.
 */
export function NfvcbPickPanel({
  postId,
  films,
}: {
  postId: Id<"approvedMovies">;
  films: Film[];
}) {
  const admin = useAdmin();
  const pick = useQuery(api.nfvcbPicks.getForPost, { postId });
  const save = useMutation(api.nfvcbPicks.save);
  const remove = useMutation(api.nfvcbPicks.remove);
  const signUpload = useAction(api.cloudinary.signUpload);

  const [itemId, setItemId] = useState<string>("");
  const [note, setNote] = useState("");
  const [trailerUrl, setTrailerUrl] = useState("");
  const [published, setPublished] = useState(false);
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterPreview, setPosterPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState<"compress" | "save" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load the stored pick into the form once it arrives (or changes elsewhere).
  useEffect(() => {
    if (pick === undefined) return;
    setItemId(pick?.itemId ?? "");
    setNote(pick?.note ?? "");
    setTrailerUrl(pick?.trailerUrl ?? "");
    setPublished(pick?.published ?? false);
    setPosterFile(null);
    setPosterPreview(null);
  }, [pick]);

  useEffect(() => () => {
    if (posterPreview) URL.revokeObjectURL(posterPreview);
  }, [posterPreview]);

  async function choosePoster(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Choose an image file.");
    setError(null);
    setBusy("compress");
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.5,
        maxWidthOrHeight: 1200,
        useWebWorker: true,
        fileType: "image/webp",
      });
      setPosterFile(compressed);
      setPosterPreview(URL.createObjectURL(compressed));
    } catch {
      setError("Image compression failed. Please try a different image.");
    } finally {
      setBusy(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleSave() {
    if (!itemId) return setError("Choose a film from this batch.");
    if (published && !posterFile && !pick?.posterUrl) {
      return setError("Upload a poster before publishing the pick.");
    }
    setError(null);
    setBusy("save");
    try {
      const posterPublicId = posterFile
        ? (await uploadToCloudinary(posterFile, await signUpload({ folder: "picks" }))).publicId
        : undefined;
      await save({
        postId,
        itemId: itemId as Id<"approvedMovieItems">,
        posterPublicId,
        note: note || undefined,
        trailerUrl: trailerUrl || undefined,
        published,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err: unknown) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  }

  async function handleRemove() {
    if (!window.confirm("Remove this month's NFVCB Pick and its poster?")) return;
    setBusy("remove");
    try {
      await remove({ postId });
    } catch (err: unknown) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  }

  const poster = posterPreview ?? pick?.posterUrl ?? null;

  return (
    <section className="rounded-2xl border border-gold/30 bg-gold/[0.04] p-6 sm:p-8">
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <Award className="size-4 text-gold" /> NFVCB Pick · Movie of the Month
            </h2>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">
              One recommended film from this batch, shown on the homepage with its poster.
              The most recent published pick is the one displayed.
            </p>
          </div>
          {pick && <PublishedPill published={pick.published} />}
        </div>

        {pick === undefined ? (
          <div className="flex justify-center py-6">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-[9rem_1fr]">
            {/* Poster */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy !== null}
                className="relative grid aspect-[2/3] w-full place-items-center overflow-hidden rounded-xl border border-dashed border-input bg-surface text-muted-foreground hover:border-gold"
              >
                {busy === "compress" ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : poster ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={poster} alt="Poster preview" className="absolute inset-0 size-full object-cover" />
                ) : (
                  <span className="flex flex-col items-center gap-1 text-xs">
                    <ImagePlus className="h-5 w-5" /> Upload poster
                  </span>
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => choosePoster(e.target.files?.[0])}
              />
              <p className="text-xs leading-snug text-muted-foreground">
                Portrait, 2:3. Only use a poster the producer has cleared for use.
              </p>
            </div>

            {/* Details */}
            <div className="grid gap-4">
              <div className="grid gap-1.5">
                <label className="text-sm font-medium">
                  Film<span className="text-destructive"> *</span>
                </label>
                <Select value={itemId || undefined} onValueChange={setItemId}>
                  <SelectTrigger className="h-10 w-full">
                    <SelectValue placeholder="Choose a film from this batch" />
                  </SelectTrigger>
                  <SelectContent>
                    {films.map((f) => (
                      <SelectItem key={f._id} value={f._id}>
                        {f.title} ({f.rating})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-1.5">
                <label htmlFor="pick-note" className="text-sm font-medium">
                  Why the Board recommends it{" "}
                  <span className="font-normal">(max {NOTE_MAX} characters)</span>
                </label>
                <textarea
                  id="pick-note"
                  rows={3}
                  maxLength={NOTE_MAX}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className={cn(fieldClass, "h-auto py-2")}
                />
                <p className="text-right text-xs text-muted-foreground">
                  {note.length}/{NOTE_MAX}
                </p>
              </div>

              <div className="grid gap-1.5">
                <label htmlFor="pick-trailer" className="text-sm font-medium">
                  Trailer URL (optional — defaults to the film&apos;s own)
                </label>
                <input
                  className={fieldClass}
                  id="pick-trailer"
                  value={trailerUrl}
                  onChange={(e) => setTrailerUrl(e.target.value)}
                  placeholder="https://…"
                />
              </div>

              <PublishSwitch published={published} onChange={setPublished} label="Show on the homepage (after saving)" />

              {error && <Notice tone="danger">{error}</Notice>}

              <div className="flex flex-wrap gap-2 pt-1">
                <Button onClick={handleSave} busy={busy === "save"} disabled={busy !== null && busy !== "save"}>
                  {saved ? "Saved" : pick ? "Save changes" : "Save pick"}
                </Button>
                {pick && admin.isSuperAdmin && (
                  <Button variant="danger" onClick={handleRemove} busy={busy === "remove"} disabled={busy !== null && busy !== "remove"}>
                    <Trash2 className="size-4" />
                    Remove pick
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
