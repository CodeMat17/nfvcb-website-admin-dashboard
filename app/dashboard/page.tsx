"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { ArrowRight, CalendarDays, Film, Newspaper, Plus } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { useAdmin } from "@/components/admin/admin-context";
import { Empty, Loading, Pill, btn, timeAgo } from "@/components/admin/kit";

const kindLabel = { news: "News", event: "Event", films: "Approved films" } as const;

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Lagos" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

const dayFmt = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short" });
const eventDates = (start: string, end: string) => {
  const s = dayFmt.format(new Date(`${start}T12:00:00`));
  return start === end ? s : `${s} – ${dayFmt.format(new Date(`${end}T12:00:00`))}`;
};

function Stat({ label, live, hidden, href }: { label: string; live: number; hidden: number; href: string }) {
  return (
    <Link href={href} className="group block py-5 transition-colors sm:px-5 sm:first:pl-0">
      <p className="text-sm text-muted-foreground group-hover:text-foreground">{label}</p>
      <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight">{live}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hidden ? `live · ${hidden} hidden` : "live"}</p>
    </Link>
  );
}

function RecentActivity() {
  const recent = useQuery(api.audit.recent, { limit: 8 });
  return (
    <section>
      <div className="flex items-end justify-between gap-4">
        <h2 className="text-base font-semibold">Recent changes</h2>
        <Link href="/dashboard/audit" className="text-sm text-muted-foreground hover:text-foreground">
          Audit trail →
        </Link>
      </div>
      {recent === undefined ? (
        <Loading />
      ) : recent.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No content changes yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-border border-y border-border">
          {recent.map((e) => (
            <li key={e._id} className="flex items-baseline justify-between gap-4 py-3 text-sm">
              <p className="min-w-0">
                <span className="font-medium">{e.actorName}</span>{" "}
                <span className="text-muted-foreground">{e.summary}</span>
              </p>
              <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(e.at)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function OverviewPage() {
  const admin = useAdmin();
  const data = useQuery(api.dashboard.overview);

  return (
    <div className="space-y-14">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-primary">
            <span className="size-1.5 rounded-full bg-primary" />
            Overview
          </p>
          <h1 className="mt-4 text-3xl font-semibold leading-[1.1] tracking-[-0.035em] sm:text-4xl">
            {greeting()}, {admin.name.split(" ")[0]}.
            <span className="text-muted-foreground"> Here&apos;s what the public site is showing.</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/post-news?new=1" className={btn.primary}>
            <Plus className="size-4" />
            New article
          </Link>
          <Link href="/dashboard/approved-movies" className={btn.secondary}>
            <Film className="size-4" />
            Approved films
          </Link>
        </div>
      </header>

      {data === undefined ? (
        <Loading />
      ) : (
        <>
          <section
            aria-label="On the website"
            className="grid grid-cols-2 divide-border border-y border-border sm:grid-cols-5 sm:divide-x"
          >
            <Stat label="News articles" href="/dashboard/post-news" {...data.counts.news} />
            <Stat label="Events" href="/dashboard/events" {...data.counts.events} />
            <Stat label="Approved-film lists" href="/dashboard/approved-movies" {...data.counts.films} />
            <Stat label="Management staff" href="/dashboard/management-staff" {...data.counts.staff} />
            <Stat label="Leadership" href="/dashboard/leadership" {...data.counts.leadership} />
          </section>

          <div className="grid gap-14 lg:grid-cols-[1.2fr_1fr]">
            <section>
              <h2 className="text-base font-semibold">Waiting to go live</h2>
              <p className="mt-1 text-sm text-muted-foreground">Drafts and hidden items, newest first.</p>
              {data.drafts.length === 0 ? (
                <div className="mt-4">
                  <Empty title="Nothing waiting">Everything you&apos;ve made is on the website.</Empty>
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-border border-y border-border">
                  {data.drafts.map((d) => (
                    <li key={d.id}>
                      <Link href={d.href} className="group flex items-center justify-between gap-4 py-3.5">
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium group-hover:text-primary">{d.title}</span>
                          <span className="text-xs text-muted-foreground">
                            {kindLabel[d.kind]} · created {timeAgo(d.at)}
                          </span>
                        </span>
                        <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-10">
              <div>
                <h2 className="text-base font-semibold">Live now</h2>
                <dl className="mt-4 divide-y divide-border border-y border-border text-sm">
                  <div className="flex items-start gap-3 py-3.5">
                    <Newspaper className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <dt className="text-xs text-muted-foreground">Latest article</dt>
                      <dd className="truncate">{data.latestNews?.title ?? "None published"}</dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 py-3.5">
                    <Film className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <dt className="text-xs text-muted-foreground">Latest approved-film list</dt>
                      <dd className="truncate">
                        {data.latestBatch
                          ? `${data.latestBatch.title}${data.latestBatch.movieCount ? ` · ${data.latestBatch.movieCount} films` : ""}`
                          : "None published"}
                      </dd>
                    </div>
                  </div>
                  {data.upcoming.map((e) => (
                    <div key={e.id} className="flex items-start gap-3 py-3.5">
                      <CalendarDays className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      <div className="min-w-0">
                        <dt className="text-xs text-muted-foreground">
                          Upcoming event · {eventDates(e.startDate, e.endDate)}
                        </dt>
                        <dd className="flex items-center gap-2">
                          <Link href={`/dashboard/events/${e.id}`} className="truncate hover:text-primary">
                            {e.title}
                          </Link>
                          {e.featured && <Pill tone="warn">On homepage</Pill>}
                        </dd>
                      </div>
                    </div>
                  ))}
                  {data.executiveDirector && !data.executiveDirector.published && (
                    <div className="py-3.5">
                      <Pill tone="draft">Executive Director profile is hidden</Pill>
                    </div>
                  )}
                </dl>
              </div>
              {admin.isSuperAdmin && <RecentActivity />}
            </section>
          </div>
        </>
      )}

      <p className="text-xs text-muted-foreground">Changes reach the public site within a minute of saving.</p>
    </div>
  );
}
