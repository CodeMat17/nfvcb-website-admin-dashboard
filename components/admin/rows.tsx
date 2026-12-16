"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Button } from "@/components/admin/kit";
import { cn } from "@/lib/utils";

/**
 * An editable list of rows inside a form (offices, fee rows, details): each
 * row can be moved or removed, and a button adds a blank one.
 */
export function Rows<T>({
  rows,
  onChange,
  blank,
  addLabel,
  children,
  className,
}: {
  rows: T[];
  onChange: (rows: T[]) => void;
  blank: () => T;
  addLabel: string;
  /** The inputs for one row; call `set` with the changed fields. */
  children: (row: T, set: (patch: Partial<T>) => void, index: number) => ReactNode;
  className?: string;
}) {
  const move = (i: number, d: -1 | 1) => {
    const next = [...rows];
    [next[i], next[i + d]] = [next[i + d]!, next[i]!];
    onChange(next);
  };
  return (
    <div className={cn("grid gap-2", className)}>
      {rows.map((row, i) => (
        <div key={i} className="flex items-start gap-2 rounded-xl border border-border p-2.5">
          <div className="min-w-0 flex-1">
            {children(row, (patch) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r))), i)}
          </div>
          <div className="flex shrink-0 flex-col gap-0.5 sm:flex-row">
            <button
              type="button"
              aria-label="Move up"
              disabled={i === 0}
              onClick={() => move(i, -1)}
              className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground disabled:opacity-30"
            >
              <ArrowUp className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Move down"
              disabled={i === rows.length - 1}
              onClick={() => move(i, 1)}
              className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground disabled:opacity-30"
            >
              <ArrowDown className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Remove row"
              onClick={() => onChange(rows.filter((_, j) => j !== i))}
              className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      ))}
      <div>
        <Button variant="small" onClick={() => onChange([...rows, blank()])}>
          <Plus className="size-3.5" /> {addLabel}
        </Button>
      </div>
    </div>
  );
}

/** Up and down buttons for reordering saved records. */
export function MoveButtons({
  onMove,
  first,
  last,
  label,
  busy,
}: {
  onMove: (direction: "up" | "down") => void;
  first: boolean;
  last: boolean;
  label: string;
  busy?: boolean;
}) {
  return (
    <span className="inline-flex">
      <button
        type="button"
        aria-label={`Move ${label} up`}
        disabled={first || busy}
        onClick={() => onMove("up")}
        className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground disabled:opacity-30"
      >
        <ArrowUp className="size-4" />
      </button>
      <button
        type="button"
        aria-label={`Move ${label} down`}
        disabled={last || busy}
        onClick={() => onMove("down")}
        className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground disabled:opacity-30"
      >
        <ArrowDown className="size-4" />
      </button>
    </span>
  );
}

/** Text with one value per line, for short lists such as emails. */
export const toLines = (values: string[]) => values.join("\n");
export const fromLines = (text: string) =>
  text
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

export const textareaClass =
  "w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-sm leading-relaxed outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40";
