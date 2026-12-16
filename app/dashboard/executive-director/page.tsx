"use client";

import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  Plus,
  Trash2,
  User,
} from "lucide-react";
import Image from "next/image";
import {
  Button,
  Field as KitField,
  Loading,
  Notice,
  PageHeader,
  PublishSwitch,
  Section,
  errorText,
  fieldClass,
} from "@/components/admin/kit";
import imageCompression from "browser-image-compression";

const MAX_IMAGE_KB = 100;

const textareaClass =
  "w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-sm leading-relaxed outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40";

function Input(props: React.ComponentProps<"input">) {
  return <input {...props} className={fieldClass} />;
}

type Entry = { title: string; org: string; note?: string };
type Row = Record<string, string | undefined>;

type FormState = {
  name: string;
  shortName: string;
  role: string;
  office: string;
  postNominals: string;
  email: string;
  headOffice: string;
  vision: string;
  foreword: string;
  // Edited as plain text: one item per line (bio: one paragraph per blank-line block).
  highlights: string;
  expertise: string;
  bio: string;
  appointment: { label: string; value: string }[];
  achievements: { title: string; body: string }[];
  education: Entry[];
  career: Entry[];
  industryRoles: Entry[];
  programmes: Entry[];
  awards: Entry[];
  publications: Entry[];
  quotes: { text: string; context: string }[];
};

const EMPTY_FORM: FormState = {
  name: "",
  shortName: "",
  role: "",
  office: "",
  postNominals: "",
  email: "",
  headOffice: "",
  vision: "",
  foreword: "",
  highlights: "",
  expertise: "",
  bio: "",
  appointment: [],
  achievements: [],
  education: [],
  career: [],
  industryRoles: [],
  programmes: [],
  awards: [],
  publications: [],
  quotes: [],
};

const ENTRY_COLUMNS = [
  { key: "title", label: "Title" },
  { key: "org", label: "Organisation" },
  { key: "note", label: "Note / dates", optional: true },
];

const ENTRY_SECTIONS = [
  ["career", "Career"],
  ["industryRoles", "Film industry leadership"],
  ["education", "Education"],
  ["programmes", "International leadership programmes"],
  ["awards", "Awards & honours"],
  ["publications", "Publications"],
] as const;

function lines(value: string): string[] {
  return value.split("\n").map((s) => s.trim()).filter(Boolean);
}

function paragraphs(value: string): string[] {
  return value.split(/\n\s*\n/).map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);
}

function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <KitField label={required ? `${label} *` : label} hint={hint}>
      {children}
    </KitField>
  );
}

function RowsEditor<T extends Row>({
  rows,
  columns,
  onChange,
  addLabel,
}: {
  rows: T[];
  columns: { key: string; label: string; optional?: boolean; multiline?: boolean }[];
  onChange: (rows: T[]) => void;
  addLabel: string;
}) {
  function setCell(i: number, key: string, value: string) {
    onChange(rows.map((r, j) => (j === i ? { ...r, [key]: value } : r)));
  }
  function move(i: number, dir: -1 | 1) {
    const next = [...rows];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    onChange(next);
  }
  function add() {
    onChange([...rows, Object.fromEntries(columns.map((c) => [c.key, ""])) as T]);
  }

  return (
    <div className="space-y-2">
      {rows.map((row, i) => (
        <div key={i} className="flex items-start gap-2 rounded-xl border border-border p-2.5">
          <div className="flex-1 grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
            {columns.map((c) =>
              c.multiline ? (
                <textarea
                  key={c.key}
                  rows={2}
                  className={textareaClass}
                  value={row[c.key] ?? ""}
                  placeholder={c.label + (c.optional ? " (optional)" : "")}
                  onChange={(e) => setCell(i, c.key, e.target.value)}
                />
              ) : (
                <Input
                  key={c.key}
                  value={row[c.key] ?? ""}
                  placeholder={c.label + (c.optional ? " (optional)" : "")}
                  onChange={(e) => setCell(i, c.key, e.target.value)}
                />
              )
            )}
          </div>
          <div className="flex shrink-0">
            <Button variant="ghost" className="size-8 px-0" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
              <ArrowUp className="size-4" />
            </Button>
            <Button variant="ghost" className="size-8 px-0" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label="Move down">
              <ArrowDown className="size-4" />
            </Button>
            <Button
              variant="ghost"
              className="size-8 px-0 text-destructive hover:text-destructive"
              onClick={() => onChange(rows.filter((_, j) => j !== i))}
              aria-label="Remove row"
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>
      ))}
      <Button variant="small" onClick={add}>
        <Plus className="size-3.5" /> {addLabel}
      </Button>
    </div>
  );
}

export default function ExecutiveDirectorPage() {
  const profile = useQuery(api.executiveDirector.getForEditor);
  const saveProfile = useMutation(api.executiveDirector.save);
  const setPublished = useMutation(api.executiveDirector.setPublished);
  const [publishing, setPublishing] = useState(false);
  const signUpload = useAction(api.cloudinary.signUpload);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageCompressing, setImageCompressing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fill the form once, when the profile first arrives, so live updates don't
  // overwrite in-progress edits.
  useEffect(() => {
    if (loaded || profile === undefined) return;
    if (profile) {
      setForm({
        name: profile.name,
        shortName: profile.shortName,
        role: profile.role,
        office: profile.office,
        postNominals: profile.postNominals,
        email: profile.email,
        headOffice: profile.headOffice,
        vision: profile.vision,
        foreword: profile.foreword,
        highlights: profile.highlights.join("\n"),
        expertise: profile.expertise.join("\n"),
        bio: profile.bio.join("\n\n"),
        appointment: profile.appointment,
        achievements: profile.achievements,
        education: profile.education,
        career: profile.career,
        industryRoles: profile.industryRoles,
        programmes: profile.programmes,
        awards: profile.awards,
        publications: profile.publications,
        quotes: profile.quotes,
      });
      setImagePreview(profile.imageUrl);
    }
    setLoaded(true);
  }, [profile, loaded]);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      return;
    }
    setError(null);
    setImageCompressing(true);
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: MAX_IMAGE_KB / 1024,
        maxWidthOrHeight: 900,
        useWebWorker: true,
        fileType: "image/webp",
      });
      if (imagePreview && imageFile) URL.revokeObjectURL(imagePreview);
      setImageFile(compressed);
      setImagePreview(URL.createObjectURL(compressed));
    } catch {
      setError("Image compression failed. Please try a different image.");
    } finally {
      setImageCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.shortName.trim() || !form.role.trim()) {
      setError("Name, short name and role are required.");
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      let imagePublicId: string | undefined;
      if (imageFile) {
        imagePublicId = (await uploadToCloudinary(imageFile, await signUpload({ folder: "executive-director" }))).publicId;
      }

      await saveProfile({
        ...form,
        highlights: lines(form.highlights),
        expertise: lines(form.expertise),
        bio: paragraphs(form.bio),
        // Empty optional notes are sent as undefined rather than "".
        ...Object.fromEntries(
          ENTRY_SECTIONS.map(([key]) => [
            key,
            form[key].map((r) => ({ title: r.title, org: r.org, note: r.note?.trim() || undefined })),
          ])
        ),
        imagePublicId,
      } as Parameters<typeof saveProfile>[0]);

      setImageFile(null);
      setSuccess("Profile saved. The public site shows the change within a minute.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: unknown) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }

  if (!loaded) return <Loading />;

  const live = !!profile && profile.published !== false;

  return (
    <div>
      <PageHeader
        label="People"
        title="Executive Director"
        lead="The profile on the Management page and the Executive Director page."
        actions={
          profile && (
            <PublishSwitch
              published={live}
              busy={publishing}
              onChange={async (next) => {
                setPublishing(true);
                setError(null);
                try {
                  await setPublished({ published: next });
                  setSuccess(next ? "The profile is live." : "The profile is hidden from the website.");
                } catch (err) {
                  setError(errorText(err));
                } finally {
                  setPublishing(false);
                }
              }}
            />
          )
        }
      />

      <div className="mt-8 space-y-3">
        {success && <Notice tone="success">{success}</Notice>}
        {profile === null && <Notice>No profile exists yet. Fill in the form and save to create it.</Notice>}
      </div>

      <form onSubmit={handleSubmit} noValidate className="divide-y divide-border">
        <Section title="Basics" description="Name and role as they appear in headings and captions.">
          <div className="grid gap-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Full name" required>
                <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Dr. Jane Doe, PhD" />
              </Field>
              <Field label="Short name" required hint="Used in captions and quote attributions.">
                <Input value={form.shortName} onChange={(e) => set("shortName", e.target.value)} placeholder="e.g. Dr. Jane Doe" />
              </Field>
              <Field label="Role" required>
                <Input value={form.role} onChange={(e) => set("role", e.target.value)} placeholder="Executive Director / Director-General" />
              </Field>
              <Field label="Office">
                <Input value={form.office} onChange={(e) => set("office", e.target.value)} />
              </Field>
              <Field label="Post-nominals">
                <Input value={form.postNominals} onChange={(e) => set("postNominals", e.target.value)} placeholder="PhD, MNIPR, …" />
              </Field>
              <Field label="Correspondence email">
                <Input value={form.email} onChange={(e) => set("email", e.target.value)} />
              </Field>
            </div>
            <Field label="Head office address">
              <Input value={form.headOffice} onChange={(e) => set("headOffice", e.target.value)} />
            </Field>
            <Field label="Highlights" hint="One per line. Shown as tags under the name.">
              <textarea rows={3} className={textareaClass} value={form.highlights} onChange={(e) => set("highlights", e.target.value)} />
            </Field>
            <Field label="Appointment details">
              <RowsEditor
                rows={form.appointment}
                columns={[
                  { key: "label", label: "Label (e.g. Appointed)" },
                  { key: "value", label: "Value" },
                ]}
                onChange={(rows) => set("appointment", rows)}
                addLabel="Add detail"
              />
            </Field>
          </div>
        </Section>

        <Section title="Photo" description={`Portrait orientation works best. Saved as WebP, under ${MAX_IMAGE_KB} KB.`}>
          <div className="grid gap-3">
            <div className="relative aspect-[4/5] w-40 overflow-hidden rounded-2xl border border-border bg-surface">
              {imagePreview ? (
                <Image src={imagePreview} alt="Photo preview" fill unoptimized className="object-cover object-top" />
              ) : (
                <User className="absolute inset-0 m-auto size-8 text-muted-foreground/60" />
              )}
            </div>
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
            <Button variant="small" className="w-fit" busy={imageCompressing} onClick={() => fileInputRef.current?.click()}>
              <ImagePlus className="size-3.5" /> {imagePreview ? "Change photo" : "Add photo"}
            </Button>
          </div>
        </Section>

        <Section title="Biography" description="The first paragraph also appears on the Management page.">
          <div className="grid gap-5">
            <Field label="Biography" hint="Separate paragraphs with a blank line.">
              <textarea rows={12} className={textareaClass} value={form.bio} onChange={(e) => set("bio", e.target.value)} />
            </Field>
            <Field label="Vision statement" hint="Shown as a pull quote on the profile.">
              <textarea rows={4} className={textareaClass} value={form.vision} onChange={(e) => set("vision", e.target.value)} />
            </Field>
            <Field label="Areas of expertise" hint="One per line.">
              <textarea rows={6} className={textareaClass} value={form.expertise} onChange={(e) => set("expertise", e.target.value)} />
            </Field>
          </div>
        </Section>

        <Section title="Key achievements">
          <RowsEditor
            rows={form.achievements}
            columns={[
              { key: "title", label: "Title" },
              { key: "body", label: "Description", multiline: true },
            ]}
            onChange={(rows) => set("achievements", rows)}
            addLabel="Add achievement"
          />
        </Section>

        {ENTRY_SECTIONS.map(([key, title]) => (
          <Section key={key} title={title}>
            <RowsEditor rows={form[key]} columns={ENTRY_COLUMNS} onChange={(rows) => set(key, rows)} addLabel="Add entry" />
          </Section>
        ))}

        <Section title="Quotes and foreword">
          <div className="grid gap-5">
            <RowsEditor
              rows={form.quotes}
              columns={[
                { key: "text", label: "Quote", multiline: true },
                { key: "context", label: "Context (e.g. On assuming office)" },
              ]}
              onChange={(rows) => set("quotes", rows)}
              addLabel="Add quote"
            />
            <Field label="Service Charter foreword">
              <textarea rows={5} className={textareaClass} value={form.foreword} onChange={(e) => set("foreword", e.target.value)} />
            </Field>
          </div>
        </Section>

        <div className="glass sticky bottom-0 -mx-5 flex flex-wrap items-center gap-3 border-t border-border px-5 py-4 sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12">
          <Button type="submit" busy={loading} disabled={imageCompressing}>
            Save profile
          </Button>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
      </form>
    </div>
  );
}
