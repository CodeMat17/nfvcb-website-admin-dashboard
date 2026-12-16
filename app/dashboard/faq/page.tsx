"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Pencil, Plus, Trash2 } from "lucide-react";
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
import { MoveButtons, textareaClass } from "@/components/admin/rows";
import { cn } from "@/lib/utils";

type Group = FunctionReturnType<typeof api.faq.listAll>[number];
type Item = Group["items"][number];

function ItemForm({
  groups,
  item,
  groupId,
  onDone,
}: {
  groups: Group[];
  item?: Item;
  groupId: Id<"faqGroups">;
  onDone: (message: string) => void;
}) {
  const save = useMutation(api.faq.saveItem);
  const [q, setQ] = useState(item?.q ?? "");
  const [a, setA] = useState(item?.a ?? "");
  const [section, setSection] = useState<Id<"faqGroups">>(item?.groupId ?? groupId);
  const [published, setPublished] = useState(item?.published ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await save({ id: item?._id, groupId: section, q, a, published });
      onDone(item ? "Question saved." : "Question added.");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="my-3 grid gap-4 rounded-2xl border border-border bg-surface/50 p-5">
      <Field label="Question" htmlFor="faq-q">
        <input id="faq-q" autoFocus value={q} onChange={(e) => setQ(e.target.value)} className={fieldClass} />
      </Field>
      <Field label="Answer" htmlFor="faq-a" hint="Plain text.">
        <textarea id="faq-a" rows={6} value={a} onChange={(e) => setA(e.target.value)} className={textareaClass} />
      </Field>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <label className="flex items-center gap-2 text-sm">
          Section
          <select
            value={section}
            onChange={(e) => setSection(e.target.value as Id<"faqGroups">)}
            className={cn(fieldClass, "h-9 w-auto")}
          >
            {groups.map((g) => (
              <option key={g._id} value={g._id}>
                {g.title}
              </option>
            ))}
          </select>
        </label>
        <PublishSwitch published={published} onChange={setPublished} />
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" busy={busy}>
          {item ? "Save question" : "Add question"}
        </Button>
        <Button variant="ghost" onClick={() => onDone("")}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function GroupTitle({ group, onDone }: { group?: Group; onDone: (message: string) => void }) {
  const save = useMutation(api.faq.saveGroup);
  const [title, setTitle] = useState(group?.title ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await save({ id: group?._id, title });
          onDone(group ? "Section renamed." : "Section added.");
        } catch (err) {
          setError(errorText(err));
        } finally {
          setBusy(false);
        }
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <input
        autoFocus
        aria-label="Section title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Section title"
        className={cn(fieldClass, "max-w-sm")}
      />
      <Button type="submit" busy={busy}>
        {group ? "Rename" : "Add section"}
      </Button>
      <Button variant="ghost" onClick={() => onDone("")}>
        Cancel
      </Button>
      {error && <p className="w-full text-sm text-destructive">{error}</p>}
    </form>
  );
}

export default function FaqPage() {
  const admin = useAdmin();
  const groups = useQuery(api.faq.listAll);
  const moveGroup = useMutation(api.faq.moveGroup);
  const removeGroup = useMutation(api.faq.removeGroup);
  const moveItem = useMutation(api.faq.moveItem);
  const setItemPublished = useMutation(api.faq.setItemPublished);
  const removeItem = useMutation(api.faq.removeItem);

  // What's open: a question being edited, a new question in a section, or a section title.
  const [editing, setEditing] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const done = (message: string) => {
    setEditing(null);
    setFlash(message ? { tone: "success", text: message } : null);
  };
  const fail = (err: unknown) => setFlash({ tone: "danger", text: errorText(err) });

  if (groups === undefined) return <Loading />;
  const total = groups.reduce((n, g) => n + g.items.length, 0);

  return (
    <div className="space-y-10">
      <PageHeader
        label="Directory"
        title="FAQ"
        lead={`${total} questions in ${groups.length} sections, shown on the public FAQ page.`}
        actions={
          editing !== "group:new" && (
            <Button variant="secondary" onClick={() => setEditing("group:new")}>
              <Plus className="size-4" /> Add section
            </Button>
          )
        }
      />

      {flash && <Notice tone={flash.tone}>{flash.text}</Notice>}
      {editing === "group:new" && <GroupTitle onDone={done} />}

      {groups.map((g, gi) => (
        <section key={g._id} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            {editing === `group:${g._id}` ? (
              <GroupTitle group={g} onDone={done} />
            ) : (
              <h2 className="text-lg font-semibold tracking-tight">
                {g.title} <span className="text-sm font-normal text-muted-foreground">{g.items.length}</span>
              </h2>
            )}
            <div className="flex items-center gap-1">
              <MoveButtons
                label={g.title}
                first={gi === 0}
                last={gi === groups.length - 1}
                onMove={(direction) => moveGroup({ id: g._id, direction }).catch(fail)}
              />
              <Button variant="small" onClick={() => setEditing(`group:${g._id}`)}>
                Rename
              </Button>
              <Button variant="small" onClick={() => setEditing(`new:${g._id}`)}>
                <Plus className="size-3.5" /> Question
              </Button>
              {admin.isSuperAdmin && (
                <Button
                  variant="small"
                  className="text-destructive"
                  aria-label={`Delete section ${g.title}`}
                  onClick={() => {
                    if (!window.confirm(`Delete the section “${g.title}” and its ${g.items.length} questions?`)) return;
                    removeGroup({ id: g._id }).then(() => done("Section deleted."), fail);
                  }}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              )}
            </div>
          </div>

          {editing === `new:${g._id}` && <ItemForm groups={groups} groupId={g._id} onDone={done} />}

          <ol className="divide-y divide-border">
            {g.items.map((item, ii) =>
              editing === `item:${item._id}` ? (
                <li key={item._id}>
                  <ItemForm groups={groups} item={item} groupId={g._id} onDone={done} />
                </li>
              ) : (
                <li key={item._id} className="flex items-start gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{item.q}</p>
                    <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{item.a}</p>
                  </div>
                  {!item.published && <PublishedPill published={false} />}
                  <div className="flex shrink-0 items-center gap-1">
                    <MoveButtons
                      label="question"
                      first={ii === 0}
                      last={ii === g.items.length - 1}
                      onMove={(direction) => moveItem({ id: item._id, direction }).catch(fail)}
                    />
                    <Button
                      variant="small"
                      onClick={() => setItemPublished({ id: item._id, published: !item.published }).catch(fail)}
                    >
                      {item.published ? "Hide" : "Publish"}
                    </Button>
                    <Button variant="small" onClick={() => setEditing(`item:${item._id}`)} aria-label="Edit question">
                      <Pencil className="size-3.5" />
                    </Button>
                    {admin.isSuperAdmin && (
                      <Button
                        variant="small"
                        className="text-destructive"
                        aria-label="Delete question"
                        onClick={() => {
                          if (!window.confirm(`Delete “${item.q}”?`)) return;
                          removeItem({ id: item._id }).then(() => done("Question deleted."), fail);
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
