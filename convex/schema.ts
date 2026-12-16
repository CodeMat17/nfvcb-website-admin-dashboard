import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// A line in the Executive Director's CV (education, career, awards, …).
export const profileEntry = v.object({
  title: v.string(),
  org: v.string(),
  note: v.optional(v.string()),
});

export default defineSchema({
  // ─── News ───────────────────────────────────────────────────────────────────
  news: defineTable({
    title: v.string(),
    slug: v.string(),
    excerpt: v.string(),
    // Legacy: bodies now live in `newsBodies` so list queries don't read them.
    // Cleared by `news.migrateBodies`; remove once every row is migrated.
    body: v.optional(v.string()),
    coverImageUrl: v.optional(v.string()),
    // Cloudinary asset behind coverImageUrl.
    coverImagePublicId: v.optional(v.string()),
    // Legacy Convex storage file; moved by cloudinary:migrateStorageImages.
    coverImageId: v.optional(v.id("_storage")),
    category: v.optional(v.string()),
    author: v.optional(v.string()),
    featured: v.optional(v.boolean()),
    publishedAt: v.optional(v.string()),
    publish: v.optional(v.boolean()),
  })
    .index("by_slug", ["slug"])
    .index("by_category", ["category"])
    .index("by_featured", ["featured"])
    .searchIndex("search_title", {
      searchField: "title",
      filterFields: ["category", "featured"],
    }),

  // Article bodies are kept apart from `news` because they can be large
  // (inline images), and every list query would otherwise read them in full.
  newsBodies: defineTable({
    newsId: v.id("news"),
    body: v.string(),
    // Cloudinary images referenced in the body, so removed ones get deleted.
    mediaPublicIds: v.optional(v.array(v.string())),
  }).index("by_newsId", ["newsId"]),

  // ─── Management Staff ───────────────────────────────────────────────────────
  managementStaff: defineTable({
    name: v.string(),
    designation: v.string(),
    // Cloudinary photo; imageId is the legacy Convex storage file.
    imageUrl: v.optional(v.string()),
    imagePublicId: v.optional(v.string()),
    imageId: v.optional(v.id("_storage")),
    order: v.number(),
    // Seniority rank: 1 = most senior. Lower numbers are listed first.
    seniority: v.optional(v.number()),
    // Hidden from the public site when false; missing means published.
    published: v.optional(v.boolean()),
  })
    .index("by_order", ["order"])
    .index("by_seniority", ["seniority"]),

  // ─── Supervisory Leadership ─────────────────────────────────────────────────
  // Federal Government tier shown above the Executive Director on the site.
  leadership: defineTable({
    name: v.string(),
    role: v.string(),
    office: v.string(),
    // Cloudinary photo; imageId is the legacy Convex storage file.
    imageUrl: v.optional(v.string()),
    imagePublicId: v.optional(v.string()),
    imageId: v.optional(v.id("_storage")),
    order: v.number(),
    // 1 = listed first.
    seniority: v.number(),
    // Hidden from the public site when false; missing means published.
    published: v.optional(v.boolean()),
  }).index("by_seniority", ["seniority"]),

  // ─── Executive Director ─────────────────────────────────────────────────────
  // Single document holding the Executive Director's full profile.
  executiveDirector: defineTable({
    name: v.string(),
    shortName: v.string(),
    role: v.string(),
    office: v.string(),
    postNominals: v.string(),
    // Cloudinary photo; imageId is the legacy Convex storage file.
    imageUrl: v.optional(v.string()),
    imagePublicId: v.optional(v.string()),
    imageId: v.optional(v.id("_storage")),
    email: v.string(),
    headOffice: v.string(),
    highlights: v.array(v.string()),
    appointment: v.array(v.object({ label: v.string(), value: v.string() })),
    vision: v.string(),
    bio: v.array(v.string()),
    expertise: v.array(v.string()),
    achievements: v.array(v.object({ title: v.string(), body: v.string() })),
    education: v.array(profileEntry),
    career: v.array(profileEntry),
    industryRoles: v.array(profileEntry),
    programmes: v.array(profileEntry),
    awards: v.array(profileEntry),
    publications: v.array(profileEntry),
    quotes: v.array(v.object({ text: v.string(), context: v.string() })),
    foreword: v.string(),
    // Hidden from the public site when false; missing means published.
    published: v.optional(v.boolean()),
  }),

  // ─── Approved Movies ────────────────────────────────────────────────────────
  // Each "post" groups a monthly batch of approved films.
  approvedMovies: defineTable({
    title: v.string(),
    slug: v.string(),
    month: v.string(),
    author: v.string(),
    date: v.optional(v.string()),
    // Denormalised from approvedMovieItems so listings don't read every film.
    movieCount: v.optional(v.number()),
    ratingCounts: v.optional(
      v.array(v.object({ rating: v.string(), count: v.number() }))
    ),
    // Hidden from the public site when false; missing means published.
    published: v.optional(v.boolean()),
  }).index("by_slug", ["slug"]),

  // Individual films stored separately to avoid the 1 MB document limit.
  approvedMovieItems: defineTable({
    postId: v.id("approvedMovies"),
    title: v.string(),
    duration: v.string(),
    producer: v.string(),
    director: v.string(),
    majorCast: v.string(),
    rating: v.string(),
    previewLocation: v.string(),
    language: v.string(),
    consumerAdvice: v.string(),
    dateOfApproval: v.string(),
    productionCompany: v.string(),
    featured: v.optional(v.boolean()),
    trailerUrl: v.optional(v.string()),
    juryNote: v.optional(v.string()),
    order: v.number(),
  })
    .index("by_postId", ["postId"])
    .index("by_featured", ["featured"]),

  // ─── NFVCB Pick ─────────────────────────────────────────────────────────────
  // One recommended film per monthly batch, shown on the homepage with its
  // poster. Film details are read from the linked approvedMovieItems row.
  nfvcbPicks: defineTable({
    postId: v.id("approvedMovies"),
    itemId: v.id("approvedMovieItems"),
    // Cloudinary poster (portrait, ideally 2:3).
    posterUrl: v.optional(v.string()),
    posterPublicId: v.optional(v.string()),
    // Why the Board recommends the film; shown as a pull quote.
    note: v.optional(v.string()),
    // Overrides the film's own trailerUrl when set.
    trailerUrl: v.optional(v.string()),
    published: v.boolean(),
  }).index("by_postId", ["postId"]),

  // ─── Events ─────────────────────────────────────────────────────────────────
  // Board events such as the annual PAO-NDCRC. Each event has its own page on
  // the public site with guests, a programme and a live-updates feed.
  events: defineTable({
    title: v.string(),
    slug: v.string(),
    // Long form of the title, e.g. what an acronym stands for.
    fullName: v.optional(v.string()),
    edition: v.optional(v.string()),
    theme: v.optional(v.string()),
    // Plain text; blank lines separate paragraphs.
    description: v.optional(v.string()),
    // YYYY-MM-DD, Lagos local dates.
    startDate: v.string(),
    endDate: v.string(),
    venue: v.string(),
    address: v.optional(v.string()),
    registrationUrl: v.optional(v.string()),
    // YouTube link for a promo / highlights video (any youtube.com or youtu.be form).
    videoUrl: v.optional(v.string()),
    // Cloudinary flyer / banner.
    bannerUrl: v.optional(v.string()),
    bannerPublicId: v.optional(v.string()),
    bannerWidth: v.optional(v.number()),
    bannerHeight: v.optional(v.number()),
    published: v.boolean(),
    // Promoted on the public homepage until the event ends.
    featured: v.boolean(),
  })
    .index("by_slug", ["slug"])
    .index("by_startDate", ["startDate"]),

  // Special guests, speakers, panelists… each usually with a poster.
  eventPeople: defineTable({
    eventId: v.id("events"),
    name: v.string(),
    // One of EVENT_ROLES in convex/events.ts.
    role: v.string(),
    // Designation / organisation shown under the name.
    title: v.optional(v.string()),
    posterUrl: v.optional(v.string()),
    posterPublicId: v.optional(v.string()),
    posterWidth: v.optional(v.number()),
    posterHeight: v.optional(v.number()),
    order: v.number(),
  }).index("by_eventId", ["eventId"]),

  // Programme entries.
  eventSessions: defineTable({
    eventId: v.id("events"),
    // YYYY-MM-DD
    day: v.string(),
    // HH:MM, 24-hour.
    startTime: v.string(),
    endTime: v.optional(v.string()),
    title: v.string(),
    description: v.optional(v.string()),
    // Free text, e.g. "Moderator: …; Panel: …".
    speakers: v.optional(v.string()),
  }).index("by_eventId", ["eventId"]),

  // Sponsors and partners, each usually with a logo / photo.
  eventSponsors: defineTable({
    eventId: v.id("events"),
    name: v.string(),
    // One of SPONSOR_KINDS in convex/events.ts.
    kind: v.string(),
    websiteUrl: v.optional(v.string()),
    logoUrl: v.optional(v.string()),
    logoPublicId: v.optional(v.string()),
    logoWidth: v.optional(v.number()),
    logoHeight: v.optional(v.number()),
    order: v.number(),
  }).index("by_eventId", ["eventId"]),

  // Short posts shown as a live feed on the event page, newest first.
  eventUpdates: defineTable({
    eventId: v.id("events"),
    title: v.optional(v.string()),
    body: v.string(),
    imageUrl: v.optional(v.string()),
    imagePublicId: v.optional(v.string()),
    imageWidth: v.optional(v.number()),
    imageHeight: v.optional(v.number()),
    postedAt: v.number(),
  }).index("by_eventId_postedAt", ["eventId", "postedAt"]),

  // ─── Dashboard accounts ─────────────────────────────────────────────────────
  // One row per person who can sign in to the dashboard. Sign-in itself
  // (password, sessions, two-factor) is Better Auth's, in its component tables;
  // this row holds the role and status. See convex/admins.ts.
  admins: defineTable({
    authUserId: v.string(),
    email: v.string(),
    name: v.string(),
    role: v.union(v.literal("superAdmin"), v.literal("administrator")),
    status: v.union(v.literal("active"), v.literal("deactivated")),
    // True while the person is still on a temporary password.
    mustChangePassword: v.boolean(),
    tempPasswordExpiresAt: v.optional(v.number()),
    failedAttempts: v.number(),
    lockedUntil: v.optional(v.number()),
    lastSignInAt: v.optional(v.number()),
    createdAt: v.number(),
    createdBy: v.optional(v.id("admins")),
    deactivatedAt: v.optional(v.number()),
  })
    .index("by_email", ["email"])
    .index("by_authUserId", ["authUserId"]),

  // ─── Reference content (phase b) ────────────────────────────────────────────
  // Moved from nfvcb2/lib/data. Public queries return the same shapes the site
  // used before, so nfvcb2 can fall back to its static copy if Convex is down.

  associations: defineTable({
    acronym: v.string(),
    name: v.string(),
    location: v.string(),
    presidentRole: v.string(),
    presidentName: v.string(),
    secretaryRole: v.string(),
    secretaryName: v.string(),
    addresses: v.array(v.string()),
    emails: v.array(v.string()),
    phones: v.array(v.string()),
    website: v.optional(v.string()),
    published: v.boolean(),
  }).index("by_acronym", ["acronym"]),

  zones: defineTable({
    // Stable anchor on the public site, e.g. "north-central".
    key: v.string(),
    zone: v.string(),
    location: v.string(),
    order: v.number(),
    offices: v.array(
      v.object({
        name: v.string(),
        officer: v.optional(v.string()),
        phone: v.optional(v.string()),
        address: v.string(),
      })
    ),
  }).index("by_order", ["order"]),

  verificationEmails: defineTable({
    office: v.string(),
    email: v.string(),
    order: v.number(),
  }).index("by_order", ["order"]),

  faqGroups: defineTable({
    key: v.string(),
    title: v.string(),
    order: v.number(),
  }).index("by_order", ["order"]),

  faqItems: defineTable({
    groupId: v.id("faqGroups"),
    q: v.string(),
    a: v.string(),
    order: v.number(),
    published: v.boolean(),
  }).index("by_group_order", ["groupId", "order"]),

  licenceCategories: defineTable({
    key: v.string(),
    title: v.string(),
    blurb: v.string(),
    order: v.number(),
  }).index("by_order", ["order"]),

  licences: defineTable({
    categoryId: v.id("licenceCategories"),
    name: v.string(),
    desc: v.string(),
    // Naira.
    amount: v.number(),
    // e.g. "per hall"; absent for a flat fee.
    unit: v.optional(v.string()),
    meta: v.array(v.object({ label: v.string(), value: v.string() })),
    order: v.number(),
  }).index("by_category_order", ["categoryId", "order"]),

  // A single document: the classification fee schedule.
  classificationFees: defineTable({
    filmFees: v.array(
      v.object({
        item: v.string(),
        runtime: v.string(),
        local: v.number(),
        english: v.number(),
        foreign: v.number(),
      })
    ),
    // Fraction, e.g. 0.3 for 30%.
    publicExhibitionSurcharge: v.number(),
    fastTrackFee: v.number(),
    onlineClassificationFee: v.number(),
    trailerFees: v.array(v.object({ label: v.string(), amount: v.number() })),
    otherFees: v.array(v.object({ label: v.string(), value: v.string() })),
  }),

  forms: defineTable({
    category: v.string(),
    title: v.string(),
    order: v.number(),
    published: v.boolean(),
    // An uploaded PDF in Convex file storage…
    file: v.optional(v.id("_storage")),
    // …or, for forms carried over from the old site, a file in nfvcb2/public.
    path: v.optional(v.string()),
    // Bytes, recorded at upload.
    size: v.optional(v.number()),
  }).index("by_order", ["order"]),

  // ─── Page content (phase c) ─────────────────────────────────────────────────
  // Each is a single document, edited as a whole.

  serviceCharter: defineTable({
    sections: v.array(
      v.object({
        key: v.string(),
        title: v.string(),
        // A lucide icon name the public page knows: Users, Clapperboard, Landmark, Heart.
        icon: v.string(),
        intro: v.string(),
        items: v.array(v.string()),
      })
    ),
  }),

  actionPlan: defineTable({
    objectives: v.array(
      v.object({ title: v.string(), objective: v.string(), strategies: v.array(v.string()) })
    ),
  }),

  policy: defineTable({
    considerations: v.array(v.string()),
    criteria: v.array(v.string()),
    regulationsLabel: v.string(),
    regulationsIntro: v.string(),
    regulations: v.array(v.string()),
  }),

  about: defineTable({
    mission: v.string(),
    vision: v.string(),
    functions: v.array(v.string()),
    philosophy: v.array(v.string()),
    strategicGoals: v.array(v.string()),
    history: v.array(v.object({ year: v.string(), title: v.string(), body: v.string() })),
  }),

  enforcement: defineTable({
    major: v.array(v.string()),
    groups: v.array(v.object({ group: v.string(), items: v.array(v.string()) })),
  }),

  departments: defineTable({
    items: v.array(
      v.object({
        name: v.string(),
        // A lucide icon name from convex/lib/departmentIcons.ts.
        icon: v.string(),
        summary: v.string(),
        // Where the public goes for this department's work, if anywhere.
        linkLabel: v.optional(v.string()),
        linkHref: v.optional(v.string()),
      })
    ),
  }),

  // Guidance text for the fixed classification symbols (convex/lib/ratings.ts).
  classificationGuide: defineTable({
    ratings: v.array(v.object({ code: v.string(), desc: v.string() })),
    onlineLetter: v.array(v.string()),
  }),

  // Head office, email desks and published service standards.
  contact: defineTable({
    addressLine: v.string(),
    city: v.string(),
    region: v.string(),
    // What "Open in Google Maps" searches for.
    mapQuery: v.string(),
    desks: v.array(
      v.object({
        task: v.string(),
        desk: v.string(),
        email: v.string(),
        body: v.string(),
        moreLabel: v.optional(v.string()),
        moreHref: v.optional(v.string()),
        // See convex/lib/contactRoles.ts.
        role: v.optional(v.union(v.literal("general"), v.literal("complaints"), v.literal("licensing"))),
        inFooter: v.boolean(),
      })
    ),
    standards: v.array(
      v.object({
        value: v.string(),
        unit: v.string(),
        label: v.string(),
        onServices: v.boolean(),
        onCharter: v.boolean(),
      })
    ),
  }),

  // The RevOP payment guide.
  paymentGuide: defineTable({
    portalUrl: v.string(),
    generate: v.array(
      v.object({
        title: v.string(),
        body: v.string(),
        note: v.optional(v.string()),
        warn: v.boolean(),
        list: v.array(v.string()),
      })
    ),
    pay: v.array(
      v.object({
        title: v.string(),
        body: v.string(),
        note: v.optional(v.string()),
        warn: v.boolean(),
        list: v.array(v.string()),
      })
    ),
    // Icon names from convex/lib/paymentIcons.ts.
    channels: v.array(v.object({ icon: v.string(), title: v.string(), body: v.string() })),
    reminders: v.array(v.object({ icon: v.string(), title: v.string(), body: v.string() })),
    officialNote: v.string(),
  }),

  // ─── Audit trail ────────────────────────────────────────────────────────────
  // Append-only; readable by the super admin only. See convex/lib/audit.ts.
  auditLog: defineTable({
    at: v.number(),
    actorId: v.optional(v.id("admins")),
    actorName: v.string(),
    actorEmail: v.optional(v.string()),
    category: v.union(v.literal("auth"), v.literal("users"), v.literal("content")),
    action: v.string(),
    summary: v.string(),
    entity: v.optional(v.string()),
    entityId: v.optional(v.string()),
    entityLabel: v.optional(v.string()),
    changes: v.optional(
      v.array(v.object({ field: v.string(), before: v.optional(v.string()), after: v.optional(v.string()) }))
    ),
    ip: v.optional(v.string()),
  })
    .index("by_at", ["at"])
    .index("by_category_at", ["category", "at"])
    .index("by_actor_at", ["actorId", "at"]),
});
