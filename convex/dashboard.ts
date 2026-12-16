import { query } from "./_generated/server";
import { requireEditor } from "./lib/access";

/** Lagos calendar date, YYYY-MM-DD, for comparing with event dates. */
function lagosToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
}

/** What's on the public site and what's waiting, for the dashboard home. */
export const overview = query({
  args: {},
  handler: async (ctx) => {
    await requireEditor(ctx);
    const [news, events, batches, staff, leaders, ed] = await Promise.all([
      ctx.db.query("news").order("desc").collect(),
      ctx.db.query("events").collect(),
      ctx.db.query("approvedMovies").order("desc").collect(),
      ctx.db.query("managementStaff").collect(),
      ctx.db.query("leadership").collect(),
      ctx.db.query("executiveDirector").first(),
    ]);
    const today = lagosToday();
    const count = <T>(rows: T[], live: (r: T) => boolean) => {
      const n = rows.filter(live).length;
      return { live: n, hidden: rows.length - n };
    };

    const drafts = [
      ...news
        .filter((n) => !n.publish)
        .map((n) => ({
          kind: "news" as const,
          id: n._id as string,
          title: n.title,
          at: n._creationTime,
          href: `/dashboard/post-news?edit=${n._id}`,
        })),
      ...events
        .filter((e) => !e.published)
        .map((e) => ({
          kind: "event" as const,
          id: e._id as string,
          title: e.title,
          at: e._creationTime,
          href: `/dashboard/events/${e._id}`,
        })),
      ...batches
        .filter((b) => b.published === false)
        .map((b) => ({
          kind: "films" as const,
          id: b._id as string,
          title: b.title,
          at: b._creationTime,
          href: `/dashboard/approved-movies/${b._id}`,
        })),
    ]
      .sort((a, b) => b.at - a.at)
      .slice(0, 8);

    const upcoming = events
      .filter((e) => e.published && e.endDate >= today)
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .slice(0, 3)
      .map((e) => ({ id: e._id, title: e.title, startDate: e.startDate, endDate: e.endDate, featured: e.featured }));

    const latestNews = news.find((n) => n.publish);
    const latestBatch = batches.find((b) => b.published !== false);

    return {
      counts: {
        news: count(news, (n) => !!n.publish),
        events: count(events, (e) => e.published),
        films: count(batches, (b) => b.published !== false),
        staff: count(staff, (s) => s.published !== false),
        leadership: count(leaders, (l) => l.published !== false),
      },
      executiveDirector: ed ? { name: ed.name, published: ed.published !== false } : null,
      latestNews: latestNews ? { title: latestNews.title, at: latestNews.publishedAt ?? null } : null,
      latestBatch: latestBatch ? { title: latestBatch.title, movieCount: latestBatch.movieCount ?? null } : null,
      upcoming,
      drafts,
    };
  },
});
