"use client";

import { use, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Trash2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdmin } from "@/components/admin/admin-context";
import { Button, Empty, Loading, PageHeader, PublishSwitch, btn } from "@/components/admin/kit";
import { EventForm } from "@/components/events/event-form";
import { GuestsPanel } from "@/components/events/guests-panel";
import { SponsorsPanel } from "@/components/events/sponsors-panel";
import { ProgrammePanel } from "@/components/events/programme-panel";
import { UpdatesPanel } from "@/components/events/updates-panel";
import { errorMessage } from "@/components/events/shared";
import { cn } from "@/lib/utils";

// The public website, for "View page" links.
const SITE_URL = process.env.NEXT_PUBLIC_PUBLIC_SITE_URL ?? "https://www.nfvcb.gov.ng";

const TABS = ["Details", "Guests", "Sponsors & partners", "Programme", "Live updates"] as const;
type Tab = (typeof TABS)[number];

export default function EventEditorPage({
  params,
}: {
  params: Promise<{ eventId: Id<"events"> }>;
}) {
  const { eventId } = use(params);
  const data = useQuery(api.events.adminGet, { id: eventId });
  const removeEvent = useMutation(api.events.remove);
  const setPublished = useMutation(api.events.setPublished);
  const admin = useAdmin();
  const [publishing, setPublishing] = useState(false);
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("Details");
  const [deleting, setDeleting] = useState(false);

  if (data === undefined) return <Loading />;
  if (data === null) {
    return (
      <Empty
        title="Event not found"
        action={
          <Link href="/dashboard/events" className={btn.secondary}>
            Back to events
          </Link>
        }
      />
    );
  }

  const { event, people, sponsors, sessions, updates } = data;
  const counts: Record<Tab, number | null> = {
    Details: null,
    Guests: people.length,
    "Sponsors & partners": sponsors.length,
    Programme: sessions.length,
    "Live updates": updates.length,
  };

  async function handleDelete() {
    if (
      !window.confirm(
        `Delete "${event.title}" with all its guests, sponsors, programme and updates? This cannot be undone.`
      )
    )
      return;
    setDeleting(true);
    try {
      await removeEvent({ id: event._id });
      router.replace("/dashboard/events");
    } catch (err) {
      window.alert(errorMessage(err));
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        back={{ href: "/dashboard/events", label: "Events" }}
        label="Event"
        title={event.title}
        lead={`/events/${event.slug}`}
        actions={
          <>
            <PublishSwitch
              published={event.published}
              busy={publishing}
              onChange={async (next) => {
                setPublishing(true);
                try {
                  await setPublished({ id: event._id, published: next });
                } catch (err) {
                  window.alert(errorMessage(err));
                } finally {
                  setPublishing(false);
                }
              }}
            />
            {event.published && (
              <a href={`${SITE_URL}/events/${event.slug}`} target="_blank" rel="noreferrer" className={btn.secondary}>
                View page <ArrowUpRight className="size-3.5" />
              </a>
            )}
          </>
        }
      />

      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-border">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
              tab === t ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t}
            {counts[t] !== null && <span className="ml-1.5 text-xs text-muted-foreground">{counts[t]}</span>}
          </button>
        ))}
      </div>

      {tab === "Details" && (
        <>
          <EventForm key={event._id} event={event} />
          {admin.isSuperAdmin && (
            <div className="flex justify-end border-t border-border pt-6">
              <Button variant="danger" busy={deleting} onClick={handleDelete}>
                <Trash2 className="size-4" />
                Delete event
              </Button>
            </div>
          )}
        </>
      )}
      {tab === "Guests" && <GuestsPanel eventId={event._id} people={people} />}
      {tab === "Sponsors & partners" && <SponsorsPanel eventId={event._id} sponsors={sponsors} />}
      {tab === "Programme" && <ProgrammePanel event={event} sessions={sessions} />}
      {tab === "Live updates" && <UpdatesPanel eventId={event._id} updates={updates} />}
    </div>
  );
}
