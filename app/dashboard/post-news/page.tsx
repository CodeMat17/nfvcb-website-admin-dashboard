"use client";

import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { useQuery, useMutation, useAction, useConvex } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdmin } from "@/components/admin/admin-context";
import {
  Button as KitButton,
  Empty,
  Field,
  Loading,
  Notice,
  PageHeader,
  Pill,
  PublishSwitch,
  PublishedPill,
  errorText,
  fieldClass,
} from "@/components/admin/kit";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Pencil, Trash2, Plus, X, ImagePlus, Search } from "lucide-react";
import Image from "next/image";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import TiptapImage from "@tiptap/extension-image";
import TiptapLink from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import imageCompression from "browser-image-compression";
import DOMPurify from "dompurify";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";

// ─── Types ───────────────────────────────────────────────────────────────────

type NewsDoc = {
  _id: Id<"news">;
  title: string;
  slug: string;
  excerpt: string;
  coverImageUrl?: string | null;
  coverImagePublicId?: string;
  coverImageId?: Id<"_storage">;
  category?: string;
  author?: string;
  featured?: boolean;
  publishedAt?: string;
  publish?: boolean;
};

const ALLOWED_CATEGORIES = ["news", "press-release", "announcement"] as const;
const MAX_TITLE = 200;
const MAX_AUTHOR = 100;
const MAX_IMAGE_KB = 300;

// ─── Sanitization helpers ─────────────────────────────────────────────────────

function sanitizeText(value: string, maxLen: number): string {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&[a-z]+;/gi, " ")
    .trim()
    .slice(0, maxLen);
}

function sanitizeBody(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "p", "br", "strong", "em", "u", "s", "h1", "h2", "h3", "h4",
      "ul", "ol", "li", "blockquote", "a", "img", "figure", "figcaption",
      "code", "pre", "hr", "div", "span",
    ],
    ALLOWED_ATTR: ["href", "src", "alt", "title", "target", "rel", "class", "style"],
    ALLOW_DATA_ATTR: false,
  });
}

// ─── Toolbar ──────────────────────────────────────────────────────────────────

type TiptapEditor = ReturnType<typeof useEditor>;

function ToolbarButton({
  onClick,
  active,
  disabled,
  title,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onMouseDown={(e) => {
        e.preventDefault();
        onClick();
      }}
      title={title}
      disabled={disabled}
      className={`px-2 py-1 text-sm rounded transition-colors disabled:opacity-40 ${
        active
          ? "bg-foreground text-background"
          : "hover:bg-muted text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function EditorToolbar({ editor }: { editor: TiptapEditor }) {
  const inlineImageRef = useRef<HTMLInputElement>(null);
  const [insertingImage, setInsertingImage] = useState(false);
  const signUpload = useAction(api.cloudinary.signUpload);

  if (!editor) return null;

  function insertLink() {
    const url = window.prompt("Enter URL:");
    if (!url) return;
    try {
      new URL(url);
    } catch {
      return;
    }
    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({ href: url, target: "_blank", rel: "noopener noreferrer" })
      .run();
  }

  async function handleInlineImageChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return;

    setInsertingImage(true);
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: MAX_IMAGE_KB / 1024,
        maxWidthOrHeight: 1600,
        useWebWorker: true,
        fileType: "image/webp",
      });

      // Upload to Cloudinary and embed its URL, so the article body stays small.
      const { url } = await uploadToCloudinary(
        compressed,
        await signUpload({ folder: "news" })
      );
      editor.chain().focus().setImage({ src: url }).run();
    } catch {
      window.alert("Image upload failed. Please try again.");
    } finally {
      setInsertingImage(false);
      if (inlineImageRef.current) inlineImageRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-wrap gap-0.5 border-b px-2 py-1.5 bg-muted/30 rounded-t-md">
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleBold().run()}
        active={editor.isActive("bold")}
        title="Bold"
      >
        <strong>B</strong>
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleItalic().run()}
        active={editor.isActive("italic")}
        title="Italic"
      >
        <em>I</em>
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        active={editor.isActive("underline")}
        title="Underline"
      >
        <u>U</u>
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleStrike().run()}
        active={editor.isActive("strike")}
        title="Strikethrough"
      >
        <s>S</s>
      </ToolbarButton>
      <span className="w-px bg-border mx-1 self-stretch" />
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        active={editor.isActive("heading", { level: 2 })}
        title="Heading 2"
      >
        H2
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        active={editor.isActive("heading", { level: 3 })}
        title="Heading 3"
      >
        H3
      </ToolbarButton>
      <span className="w-px bg-border mx-1 self-stretch" />
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        active={editor.isActive("bulletList")}
        title="Bullet list"
      >
        • List
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        active={editor.isActive("orderedList")}
        title="Numbered list"
      >
        1. List
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        active={editor.isActive("blockquote")}
        title="Blockquote"
      >
        ❝
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        active={editor.isActive("codeBlock")}
        title="Code block"
      >
        {"</>"}
      </ToolbarButton>
      <span className="w-px bg-border mx-1 self-stretch" />
      <ToolbarButton
        onClick={() => editor.chain().focus().setTextAlign("left").run()}
        active={editor.isActive({ textAlign: "left" })}
        title="Align left"
      >
        ←
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().setTextAlign("center").run()}
        active={editor.isActive({ textAlign: "center" })}
        title="Align center"
      >
        ↔
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().setTextAlign("right").run()}
        active={editor.isActive({ textAlign: "right" })}
        title="Align right"
      >
        →
      </ToolbarButton>
      <span className="w-px bg-border mx-1 self-stretch" />
      <ToolbarButton onClick={insertLink} title="Insert link">
        🔗
      </ToolbarButton>

      <input
        ref={inlineImageRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleInlineImageChange}
      />
      <ToolbarButton
        onClick={() => inlineImageRef.current?.click()}
        disabled={insertingImage}
        title={insertingImage ? "Inserting image…" : "Insert image from device"}
      >
        {insertingImage ? "⏳" : "🖼"}
      </ToolbarButton>

      <span className="w-px bg-border mx-1 self-stretch" />
      <ToolbarButton
        onClick={() => editor.chain().focus().undo().run()}
        title="Undo"
      >
        ↩
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().redo().run()}
        title="Redo"
      >
        ↪
      </ToolbarButton>
    </div>
  );
}

// ─── Empty form state ─────────────────────────────────────────────────────────

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const EMPTY_FORM = {
  title: "",
  category: "news" as string,
  author: "",
  featured: false,
  publishedAt: todayIso(),
  publish: false,
};

// ─── Main page ────────────────────────────────────────────────────────────────

export default function PostNewsPage() {
  const convex = useConvex();
  const items = useQuery(api.news.listAll) as NewsDoc[] | undefined;
  const createNews = useMutation(api.news.create);
  const updateNews = useMutation(api.news.update);
  const togglePublish = useMutation(api.news.togglePublish);
  const removeNews = useMutation(api.news.remove);
  const [togglingId, setTogglingId] = useState<Id<"news"> | null>(null);
  const admin = useAdmin();
  const [filter, setFilter] = useState<"all" | "live" | "drafts">("all");
  const [query, setQuery] = useState("");
  const signUpload = useAction(api.cloudinary.signUpload);

  const [form, setForm] = useState(EMPTY_FORM);

  const [editingId, setEditingId] = useState<Id<"news"> | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<Id<"news"> | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageCompressing, setImageCompressing] = useState(false);
  const [existingImageId, setExistingImageId] = useState<string | null>(null);
  const [clearExistingImage, setClearExistingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TiptapImage.configure({ inline: false, allowBase64: true }),
      TiptapLink.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: "Write the article body here…" }),
    ],
    content: "",
    editorProps: {
      attributes: {
        class:
          "prose prose-sm dark:prose-invert max-w-none min-h-[280px] px-4 py-3 focus:outline-none",
      },
    },
  });

  const handleImageChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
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
          maxWidthOrHeight: 1600,
          useWebWorker: true,
          fileType: "image/webp",
        });

        setImageFile(compressed);
        setImagePreview(URL.createObjectURL(compressed));
        setClearExistingImage(true);
      } catch {
        setError("Image compression failed. Please try a different image.");
      } finally {
        setImageCompressing(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    },
    []
  );

  function removeImage() {
    setImageFile(null);
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImagePreview(null);
    setClearExistingImage(true);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  // Links from the overview: ?new=1 opens a blank article, ?edit=<id> an existing one.
  const [handledLink, setHandledLink] = useState(false);
  useEffect(() => {
    if (handledLink || !editor || items === undefined) return;
    setHandledLink(true);
    const params = new URLSearchParams(window.location.search);
    const edit = params.get("edit");
    const target = edit ? items.find((i) => i._id === edit) : undefined;
    if (target) void startEdit(target);
    else if (params.get("new")) startCreate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, items, handledLink]);

  const visible = useMemo(() => {
    if (!items) return undefined;
    const q = query.trim().toLowerCase();
    return items.filter(
      (i) =>
        (filter === "all" || (filter === "live" ? !!i.publish : !i.publish)) &&
        (!q || `${i.title} ${i.author ?? ""} ${i.category ?? ""}`.toLowerCase().includes(q)),
    );
  }, [items, filter, query]);

  function startCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    editor?.commands.clearContent();
    setImageFile(null);
    setImagePreview(null);
    setExistingImageId(null);
    setClearExistingImage(false);
    setError(null);
    setSuccess(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function startEdit(item: NewsDoc) {
    // Bodies aren't included in listAll (they can be large), so load on demand.
    let body = "";
    try {
      body = (await convex.query(api.news.getById, { id: item._id }))?.body ?? "";
    } catch {
      setError("Could not load the article body. Please try again.");
      return;
    }
    setEditingId(item._id);
    setForm({
      title: item.title,
      category: item.category ?? "news",
      author: item.author ?? "",
      featured: item.featured ?? false,
      publishedAt: item.publishedAt ?? todayIso(),
      publish: item.publish ?? false,
    });
    editor?.commands.setContent(body);
    setImageFile(null);
    setImagePreview(item.coverImageUrl ?? null);
    setExistingImageId(item.coverImagePublicId ?? item.coverImageId ?? null);
    setClearExistingImage(false);
    setError(null);
    setSuccess(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    editor?.commands.clearContent();
    if (imagePreview && imageFile) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview(null);
    setExistingImageId(null);
    setClearExistingImage(false);
    setError(null);
    setSuccess(null);
    setShowForm(false);
  }

  function validateClient(): string | null {
    const title = sanitizeText(form.title, MAX_TITLE);
    if (!title) return "Title is required.";

    const body = editor?.getHTML() ?? "";
    const bodyText = body.replace(/<[^>]*>/g, "").trim();
    if (!bodyText) return "Body content is required.";

    if (form.author && sanitizeText(form.author, MAX_AUTHOR).length === 0)
      return "Author name is invalid.";

    if (!ALLOWED_CATEGORIES.includes(form.category as (typeof ALLOWED_CATEGORIES)[number]))
      return "Invalid category selected.";

    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clientError = validateClient();
    if (clientError) {
      setError(clientError);
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const title = sanitizeText(form.title, MAX_TITLE);
      const author = sanitizeText(form.author, MAX_AUTHOR);
      const rawBody = editor?.getHTML() ?? "";
      const body = sanitizeBody(rawBody);

      let coverImagePublicId: string | undefined;
      if (imageFile) {
        const uploaded = await uploadToCloudinary(
          imageFile,
          await signUpload({ folder: "news" })
        );
        coverImagePublicId = uploaded.publicId;
      }

      const payload = {
        title,
        body,
        category: form.category || undefined,
        author: author || undefined,
        featured: form.featured || undefined,
        publishedAt: form.publishedAt || undefined,
        publish: form.publish,
        ...(coverImagePublicId ? { coverImagePublicId } : {}),
        ...(clearExistingImage && !coverImagePublicId ? { clearCoverImage: true as const } : {}),
      };

      if (editingId) {
        await updateNews({ id: editingId, ...payload });
        setSuccess("Article updated successfully.");
      } else {
        await createNews(payload);
        setSuccess("Article created successfully.");
      }

      setEditingId(null);
      setForm(EMPTY_FORM);
      editor?.commands.clearContent();
      if (imagePreview && imageFile) URL.revokeObjectURL(imagePreview);
      setImageFile(null);
      setImagePreview(null);
      setExistingImageId(null);
      setClearExistingImage(false);
      setShowForm(false);
    } catch (err: unknown) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleTogglePublish(item: NewsDoc) {
    setTogglingId(item._id);
    setError(null);
    try {
      await togglePublish({ id: item._id, publish: !item.publish });
    } catch (err: unknown) {
      setError(errorText(err));
    } finally {
      setTogglingId(null);
    }
  }

  async function handleDelete(id: Id<"news">) {
    if (!window.confirm("Delete this article? This cannot be undone.")) return;
    setDeletingId(id);
    setError(null);
    setSuccess(null);
    try {
      await removeNews({ id });
      setSuccess("Article deleted.");
      if (editingId === id) cancelForm();
    } catch (err: unknown) {
      setError(errorText(err));
    } finally {
      setDeletingId(null);
    }
  }

  const categoryLabel: Record<string, string> = { news: "News", "press-release": "Press release", announcement: "Announcement" };

  return (
    <div className="space-y-10">
      <PageHeader
        label="Content"
        title="News"
        lead="Articles, press releases and announcements."
        actions={
          !showForm && (
            <KitButton onClick={startCreate}>
              <Plus className="size-4" /> New article
            </KitButton>
          )
        }
      />

      {success && !showForm && <Notice tone="success">{success}</Notice>}
      {error && !showForm && <Notice tone="danger">{error}</Notice>}

      {showForm && (
        <form onSubmit={handleSubmit} noValidate className="rounded-2xl border border-border p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-lg font-semibold tracking-tight">{editingId ? "Edit article" : "New article"}</h2>
            <button type="button" onClick={cancelForm} aria-label="Close" className="text-muted-foreground hover:text-foreground">
              <X className="size-5" />
            </button>
          </div>

          <div className="mt-6 grid gap-6">
            <Field label="Title" hint={`${form.title.length}/${MAX_TITLE}`} htmlFor="news-title">
              <input
                id="news-title"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value.slice(0, MAX_TITLE) }))}
                placeholder="Article title"
                maxLength={MAX_TITLE}
                className={cn(fieldClass, "h-12 text-base font-medium")}
              />
            </Field>

            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Author" htmlFor="news-author">
                <input
                  id="news-author"
                  value={form.author}
                  onChange={(e) => setForm((f) => ({ ...f, author: e.target.value.slice(0, MAX_AUTHOR) }))}
                  placeholder="e.g. Corporate Affairs"
                  maxLength={MAX_AUTHOR}
                  className={fieldClass}
                />
              </Field>
              <Field label="Category">
                <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v ?? "news" }))}>
                  <SelectTrigger className="h-10 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="news">News</SelectItem>
                    <SelectItem value="press-release">Press release</SelectItem>
                    <SelectItem value="announcement">Announcement</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Date shown">
                <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                  <PopoverTrigger
                    render={
                      <button
                        type="button"
                        className={cn(fieldClass, "inline-flex items-center gap-2 text-left hover:bg-foreground/[0.03]")}
                      />
                    }
                  >
                    <CalendarIcon className="size-4 shrink-0 text-muted-foreground" />
                    {form.publishedAt ? format(new Date(form.publishedAt + "T00:00:00"), "PPP") : "Pick a date"}
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={form.publishedAt ? new Date(form.publishedAt + "T00:00:00") : undefined}
                      onSelect={(d) => {
                        setForm((f) => ({
                          ...f,
                          publishedAt: d
                            ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
                            : f.publishedAt,
                        }));
                        setCalendarOpen(false);
                      }}
                      captionLayout="dropdown"
                      startMonth={new Date(2000, 0)}
                      endMonth={new Date(2100, 11)}
                    />
                  </PopoverContent>
                </Popover>
              </Field>
            </div>

            <div className="grid gap-3">
              <p className="text-sm font-medium">Cover image</p>
              {imagePreview && !(clearExistingImage && !imageFile) && (
                <div className="relative aspect-[16/7] w-full max-w-2xl overflow-hidden rounded-xl border border-border bg-surface">
                  <Image src={imagePreview} alt="Cover preview" fill unoptimized className="object-cover" />
                  <button
                    type="button"
                    onClick={removeImage}
                    className="absolute right-3 top-3 rounded-full bg-background/85 px-3 py-1 text-xs font-medium hover:bg-destructive hover:text-white"
                  >
                    Remove
                  </button>
                </div>
              )}
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} id="cover-image-input" />
              <div className="flex flex-wrap items-center gap-3">
                <KitButton variant="small" busy={imageCompressing} onClick={() => fileInputRef.current?.click()}>
                  <ImagePlus className="size-3.5" />
                  {imagePreview && !(clearExistingImage && !imageFile) ? "Change image" : "Add image"}
                </KitButton>
                <span className="text-xs text-muted-foreground">
                  {imageFile
                    ? `${imageFile.name} (${(imageFile.size / 1024).toFixed(0)} KB)`
                    : `Wide images work best. Saved as WebP, under ${MAX_IMAGE_KB} KB.`}
                </span>
              </div>
            </div>

            <div className="grid gap-2">
              <p className="text-sm font-medium">Article</p>
              <div className="overflow-hidden rounded-xl border border-input focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/40">
                <EditorToolbar editor={editor} />
                <EditorContent editor={editor} />
              </div>
            </div>

            <div className="flex flex-wrap gap-x-8 gap-y-3">
              <PublishSwitch
                published={form.publish}
                onChange={(v) => setForm((f) => ({ ...f, publish: v }))}
                label="Publish on the website"
              />
              <PublishSwitch
                published={form.featured}
                onChange={(v) => setForm((f) => ({ ...f, featured: v }))}
                label="Feature at the top of the newsroom"
              />
            </div>

            {error && <Notice tone="danger">{error}</Notice>}

            <div className="flex gap-2">
              <KitButton type="submit" busy={loading} disabled={imageCompressing}>
                {editingId ? "Save changes" : form.publish ? "Publish article" : "Save draft"}
              </KitButton>
              <KitButton variant="ghost" onClick={cancelForm}>
                Cancel
              </KitButton>
            </div>
          </div>
        </form>
      )}

      {items === undefined ? (
        <Loading />
      ) : items.length === 0 ? (
        !showForm && <Empty title="No articles yet" action={<KitButton onClick={startCreate}>New article</KitButton>} />
      ) : (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div role="tablist" aria-label="Filter articles" className="flex gap-1 rounded-full border border-border p-1">
              {(
                [
                  ["all", `All ${items.length}`],
                  ["live", `Live ${items.filter((i) => i.publish).length}`],
                  ["drafts", `Drafts ${items.filter((i) => !i.publish).length}`],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  role="tab"
                  aria-selected={filter === value}
                  onClick={() => setFilter(value)}
                  className={cn(
                    "h-8 rounded-full px-3.5 text-sm transition-colors",
                    filter === value ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="relative min-w-56 flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search articles"
                aria-label="Search articles"
                className={cn(fieldClass, "h-10 rounded-full pl-9")}
              />
            </div>
          </div>

          <ul className="divide-y divide-border border-y border-border">
            {visible?.map((item) => (
              <li key={item._id} className={cn("flex items-start gap-4 py-4", editingId === item._id && "opacity-50")}>
                <div className="relative hidden aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-surface sm:block">
                  {item.coverImageUrl && <Image src={item.coverImageUrl} alt="" fill unoptimized className="object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => startEdit(item)} className="text-left font-medium hover:text-primary">
                    {item.title}
                  </button>
                  <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">{item.excerpt}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <PublishedPill published={!!item.publish} />
                    {item.featured && <Pill tone="warn">Featured</Pill>}
                    {item.category && <span>{categoryLabel[item.category] ?? item.category}</span>}
                    <span>
                      {item.publishedAt ? format(new Date(item.publishedAt + "T00:00:00"), "d MMM yyyy") : "No date"}
                      {item.author && ` · ${item.author}`}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap justify-end gap-1">
                  <KitButton variant="small" busy={togglingId === item._id} onClick={() => handleTogglePublish(item)}>
                    {item.publish ? "Unpublish" : "Publish"}
                  </KitButton>
                  <KitButton variant="small" onClick={() => startEdit(item)} aria-label={`Edit ${item.title}`}>
                    <Pencil className="size-3.5" />
                  </KitButton>
                  {admin.isSuperAdmin && (
                    <KitButton
                      variant="small"
                      className="text-destructive"
                      busy={deletingId === item._id}
                      onClick={() => handleDelete(item._id)}
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="size-3.5" />
                    </KitButton>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {visible?.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">No articles match.</p>}
        </section>
      )}
    </div>
  );
}
