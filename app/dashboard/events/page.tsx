"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Plus } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { EventForm } from "@/components/events/event-form";
import { formatDay } from "@/components/events/shared";
import { Button, Empty, Loading, Notice, PageHeader, Pill, PublishedPill, errorText } from "@/components/admin/kit";

export default function EventsPage() {
  const events = useQuery(api.events.adminList);
  const setPublished = useMutation(api.events.setPublished);
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<Id<"events"> | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggle(id: Id<"events">, published: boolean) {
    setBusyId(id);
    setError(null);
    try {
      await setPublished({ id, published });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-10">
      <PageHeader
        label="Content"
        title="Events"
        lead="Event pages with guests, sponsors, programme and live updates."
        actions={
          !creating && (
            <Button onClick={() => setCreating(true)}>
              <Plus className="size-4" /> New event
            </Button>
          )
        }
      />

      {error && <Notice tone="danger">{error}</Notice>}

      {creating && (
        <div className="rounded-2xl border border-border p-6 sm:p-8">
          <h2 className="mb-6 text-lg font-semibold tracking-tight">New event</h2>
          <EventForm onSaved={(id) => router.push(`/dashboard/events/${id}`)} onCancel={() => setCreating(false)} />
        </div>
      )}

      {events === undefined ? (
        <Loading />
      ) : events.length === 0 ? (
        !creating && <Empty title="No events yet" action={<Button onClick={() => setCreating(true)}>New event</Button>} />
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {events.map((e) => (
            <li key={e._id} className="flex flex-wrap items-center gap-4 py-4 sm:flex-nowrap">
              <Link href={`/dashboard/events/${e._id}`} className="group min-w-0 flex-1">
                <p className="truncate font-medium group-hover:text-primary">{e.title}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {formatDay(e.startDate)}
                  {e.endDate !== e.startDate && ` – ${formatDay(e.endDate)}`} · {e.venue}
                </p>
              </Link>
              {e.featured && <Pill tone="warn">On homepage</Pill>}
              <PublishedPill published={e.published} />
              <div className="flex shrink-0 gap-1">
                <Button variant="small" busy={busyId === e._id} onClick={() => toggle(e._id, !e.published)}>
                  {e.published ? "Hide" : "Publish"}
                </Button>
                <Link
                  href={`/dashboard/events/${e._id}`}
                  className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-medium hover:bg-foreground/[0.05]"
                >
                  Edit <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
