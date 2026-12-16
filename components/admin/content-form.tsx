"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Button, Notice, errorText } from "@/components/admin/kit";
import { Rows, textareaClass } from "@/components/admin/rows";
import { cn } from "@/lib/utils";

/*
 * Building blocks for pages whose content is saved as one document
 * (service charter, policy, action plan, about, law enforcement).
 */

/** An editable list of sentences: one textarea per entry, reorderable. */
export function TextList({
  items,
  onChange,
  addLabel,
  label,
  placeholder,
  rows = 2,
}: {
  items: string[];
  onChange: (items: string[]) => void;
  addLabel: string;
  /** Names each entry for screen readers, e.g. "Criterion". */
  label: string;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <Rows
      rows={items.map((text) => ({ text }))}
      onChange={(next) => onChange(next.map((r) => r.text))}
      blank={() => ({ text: "" })}
      addLabel={addLabel}
    >
      {(r, set, i) => (
        <div className="flex items-start gap-3">
          <span className="w-6 shrink-0 pt-2 text-right font-mono text-xs tabular-nums text-muted-foreground">{i + 1}</span>
          <textarea
            aria-label={`${label} ${i + 1}`}
            rows={rows}
            value={r.text}
            placeholder={placeholder}
            onChange={(e) => set({ text: e.target.value })}
            className={cn(textareaClass, "resize-y")}
          />
        </div>
      )}
    </Rows>
  );
}

/**
 * A whole-page form: wraps the sections, and puts a save button and the
 * result message at the end. `onSave` throws to report an error.
 */
export function ContentForm({
  onSave,
  saveLabel = "Save changes",
  children,
}: {
  onSave: () => Promise<unknown>;
  saveLabel?: string;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await onSave();
      setMessage({ tone: "success", text: "Saved. The public pages update within a minute." });
    } catch (err) {
      setMessage({ tone: "danger", text: errorText(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="divide-y divide-border">
      {children}
      <div className="sticky bottom-0 z-10 -mx-1 space-y-3 bg-background/90 px-1 py-5 backdrop-blur">
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <Button type="submit" busy={busy}>
          {saveLabel}
        </Button>
      </div>
    </form>
  );
}
