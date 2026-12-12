import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

/* ------------------------------------------------------------------ *
 * Better Auth core tables. A row in `user` IS a tutor — every app
 * table below hangs off user.id as its tenant key.
 * Field names match @better-auth/core/db getAuthTables().
 * ------------------------------------------------------------------ */

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("emailVerified", { mode: "boolean" })
    .notNull()
    .default(false),
  image: text("image"),
  createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp" }).notNull(),
  // hedwig additions
  studioName: text("studioName"),
});

export const session = sqliteTable("session", {
  id: text("id").primaryKey(),
  expiresAt: integer("expiresAt", { mode: "timestamp" }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp" }).notNull(),
  ipAddress: text("ipAddress"),
  userAgent: text("userAgent"),
  userId: text("userId")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = sqliteTable("account", {
  id: text("id").primaryKey(),
  accountId: text("accountId").notNull(),
  providerId: text("providerId").notNull(),
  userId: text("userId")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("accessToken"),
  refreshToken: text("refreshToken"),
  idToken: text("idToken"),
  accessTokenExpiresAt: integer("accessTokenExpiresAt", { mode: "timestamp" }),
  refreshTokenExpiresAt: integer("refreshTokenExpiresAt", {
    mode: "timestamp",
  }),
  scope: text("scope"),
  password: text("password"),
  createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp" }).notNull(),
});

export const verification = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expiresAt", { mode: "timestamp" }).notNull(),
  createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp" }).notNull(),
});

/* ------------------------------------------------------------------ *
 * OAuth for the admin MCP (Better Auth's mcp plugin). Claude registers
 * itself as an application, the admin allows it on /oauth/authorize,
 * and it gets a token that /api/mcp accepts. Field names match the
 * plugin's schema (better-auth/plugins/oidc-provider).
 * ------------------------------------------------------------------ */

export const oauthApplication = sqliteTable(
  "oauthApplication",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    icon: text("icon"),
    metadata: text("metadata"),
    clientId: text("clientId").notNull().unique(),
    clientSecret: text("clientSecret"),
    /** Comma-separated: where codes may be sent after the admin allows it. */
    redirectUrls: text("redirectUrls").notNull(),
    type: text("type").notNull(),
    disabled: integer("disabled", { mode: "boolean" }).default(false),
    userId: text("userId").references(() => user.id, { onDelete: "cascade" }),
    createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updatedAt", { mode: "timestamp" }).notNull(),
  },
  (t) => [index("oauth_application_user_idx").on(t.userId)],
);

export const oauthAccessToken = sqliteTable(
  "oauthAccessToken",
  {
    id: text("id").primaryKey(),
    accessToken: text("accessToken").notNull().unique(),
    refreshToken: text("refreshToken").notNull().unique(),
    accessTokenExpiresAt: integer("accessTokenExpiresAt", { mode: "timestamp" }).notNull(),
    refreshTokenExpiresAt: integer("refreshTokenExpiresAt", { mode: "timestamp" }).notNull(),
    clientId: text("clientId")
      .notNull()
      .references(() => oauthApplication.clientId, { onDelete: "cascade" }),
    userId: text("userId").references(() => user.id, { onDelete: "cascade" }),
    scopes: text("scopes").notNull(),
    createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updatedAt", { mode: "timestamp" }).notNull(),
  },
  (t) => [
    index("oauth_access_token_client_idx").on(t.clientId),
    index("oauth_access_token_user_idx").on(t.userId),
  ],
);

export const oauthConsent = sqliteTable(
  "oauthConsent",
  {
    id: text("id").primaryKey(),
    clientId: text("clientId")
      .notNull()
      .references(() => oauthApplication.clientId, { onDelete: "cascade" }),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    scopes: text("scopes").notNull(),
    consentGiven: integer("consentGiven", { mode: "boolean" }).notNull(),
    createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updatedAt", { mode: "timestamp" }).notNull(),
  },
  (t) => [
    index("oauth_consent_client_idx").on(t.clientId),
    index("oauth_consent_user_idx").on(t.userId),
  ],
);

/* ------------------------------------------------------------------ *
 * Invites
 *
 * Signup is open to anyone — this is just a personal nudge: the admin
 * emails someone a pitch, and the link prefills their email on the
 * signup form. The invite's own id is the token in that link — one
 * fewer column, and nothing else ever needs to reference an invite by a
 * separate public value. `acceptedAt`/`acceptedUserId` are a courtesy
 * note ("this landed"), not a gate — signing up never depends on them.
 * ------------------------------------------------------------------ */

export const invite = sqliteTable(
  "invite",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    invitedBy: text("invited_by")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    acceptedAt: integer("accepted_at", { mode: "timestamp" }),
    acceptedUserId: text("accepted_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    revokedAt: integer("revoked_at", { mode: "timestamp" }),
  },
  (t) => [index("invite_email_idx").on(t.email)],
);

/* ------------------------------------------------------------------ *
 * Students
 * ------------------------------------------------------------------ */

export const student = sqliteTable(
  "student",
  {
    id: text("id").primaryKey(),
    tutorId: text("tutor_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    instrument: text("instrument"),
    level: text("level"),
    /** Contact of record for minors. */
    parentEmail: text("parent_email"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [index("student_tutor_idx").on(t.tutorId)],
);

/**
 * How a student gets in: their phone number plus a 4-digit PIN.
 *
 * Phone numbers are deliberately NOT unique — siblings at the same studio
 * routinely share a parent's mobile. The PIN is what identifies which
 * student is signing in; see loginStudent() in lib/student-session.ts.
 */
export const access = sqliteTable(
  "access",
  {
    studentId: text("student_id")
      .primaryKey()
      .references(() => student.id, { onDelete: "cascade" }),
    /**
     * Normalised to E.164 by lib/phone.ts before it ever reaches here.
     * Nullable only because students created before phone sign-in existed
     * don't have one — they can't sign in until their tutor adds it.
     * The create form requires it.
     */
    phone: text("phone"),
    pinHash: text("pin_hash").notNull(),
    /** Bumped when a new PIN is issued, so old cookies stop working. */
    generation: integer("generation").notNull().default(1),
    rotatedAt: integer("rotated_at", { mode: "timestamp" }),
    lastSeenAt: integer("last_seen_at", { mode: "timestamp" }),
  },
  (t) => [index("access_phone_idx").on(t.phone)],
);

/**
 * Failed sign-ins are counted against the phone number, not the student.
 * Keying it per student would let one sibling's typos lock out the other,
 * and would leave a shared number with no effective limit at all.
 */
export const phoneLockout = sqliteTable("phone_lockout", {
  phone: text("phone").primaryKey(),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: integer("locked_until", { mode: "timestamp" }),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

/* ------------------------------------------------------------------ *
 * Library
 * ------------------------------------------------------------------ */

/** pdf lives in R2; link and video are just URLs we render nicely. */
export const material = sqliteTable(
  "material",
  {
    id: text("id").primaryKey(),
    tutorId: text("tutor_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["pdf", "link", "video"] }).notNull(),
    title: text("title").notNull(),
    description: text("description"),
    /** kind = pdf */
    r2Key: text("r2_key"),
    sizeBytes: integer("size_bytes"),
    /** kind = link | video */
    url: text("url"),
    embedProvider: text("embed_provider"),
    /** Filled by the weekly link-rot cron. */
    linkOk: integer("link_ok", { mode: "boolean" }),
    linkCheckedAt: integer("link_checked_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [index("material_tutor_idx").on(t.tutorId)],
);

export const tag = sqliteTable(
  "tag",
  {
    id: text("id").primaryKey(),
    tutorId: text("tutor_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
  },
  (t) => [uniqueIndex("tag_tutor_name_idx").on(t.tutorId, t.name)],
);

export const materialTag = sqliteTable(
  "material_tag",
  {
    materialId: text("material_id")
      .notNull()
      .references(() => material.id, { onDelete: "cascade" }),
    tagId: text("tag_id")
      .notNull()
      .references(() => tag.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.materialId, t.tagId] }),
    index("material_tag_tag_idx").on(t.tagId),
  ],
);

/* ------------------------------------------------------------------ *
 * Delivery: the shelf (permanent) and lesson notes (weekly)
 * ------------------------------------------------------------------ */

/** Material the tutor pins to a student, independent of any lesson. */
export const shelf = sqliteTable(
  "shelf",
  {
    studentId: text("student_id")
      .notNull()
      .references(() => student.id, { onDelete: "cascade" }),
    materialId: text("material_id")
      .notNull()
      .references(() => material.id, { onDelete: "cascade" }),
    pinnedAt: integer("pinned_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [primaryKey({ columns: [t.studentId, t.materialId] })],
);

/**
 * `summaryShared` and `homework` are visible to the student.
 * `notesPrivate` must never leave the admin — see lib/dal/student.ts,
 * which is the only module allowed to read notes for the portal.
 */
export const lessonNote = sqliteTable(
  "lesson_note",
  {
    id: text("id").primaryKey(),
    tutorId: text("tutor_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    studentId: text("student_id")
      .notNull()
      .references(() => student.id, { onDelete: "cascade" }),
    /** YYYY-MM-DD, the date of the lesson itself. */
    date: text("date").notNull(),
    summaryShared: text("summary_shared"),
    homework: text("homework"),
    notesPrivate: text("notes_private"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [index("lesson_note_student_idx").on(t.studentId, t.date)],
);

export const noteMaterial = sqliteTable(
  "note_material",
  {
    noteId: text("note_id")
      .notNull()
      .references(() => lessonNote.id, { onDelete: "cascade" }),
    materialId: text("material_id")
      .notNull()
      .references(() => material.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.noteId, t.materialId] })],
);

/* ------------------------------------------------------------------ *
 * Link in Bio
 *
 * One public page per account in v1. See docs/link-in-bio.md.
 * ------------------------------------------------------------------ */

export const bioPage = sqliteTable(
  "bio_page",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id")
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Lowercase, without the leading @. Validated in lib/bio/handles.ts. */
    handle: text("handle").notNull(),
    title: text("title").notNull(),
    tagline: text("tagline"),
    avatarKey: text("avatar_key"),
    themePreset: text("theme_preset").notNull().default("midnight"),
    /** Hex, overrides the preset's accent when set. */
    accentColor: text("accent_color"),
    backgroundKind: text("background_kind", {
      enum: ["preset", "solid", "gradient", "image"],
    })
      .notNull()
      .default("preset"),
    /** Hex for solid/gradient, an R2 key for image. */
    backgroundValue: text("background_value"),
    published: integer("published", { mode: "boolean" })
      .notNull()
      .default(false),
    /** The "Made with Trenodo" footer. On by default; theirs to turn off. */
    showCredit: integer("show_credit", { mode: "boolean" })
      .notNull()
      .default(true),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [uniqueIndex("bio_page_handle_idx").on(t.handle)],
);

/** Old handles keep resolving — printed QR codes outlive a rename. */
export const bioHandleHistory = sqliteTable("bio_handle_history", {
  handle: text("handle").primaryKey(),
  pageId: text("page_id")
    .notNull()
    .references(() => bioPage.id, { onDelete: "cascade" }),
  changedAt: integer("changed_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

/**
 * `config` is JSON, shaped per kind and validated with zod at the edge of
 * every action — block kinds multiply, and a column per kind means a
 * migration per idea.
 */
export const bioBlock = sqliteTable(
  "bio_block",
  {
    id: text("id").primaryKey(),
    pageId: text("page_id")
      .notNull()
      .references(() => bioPage.id, { onDelete: "cascade" }),
    kind: text("kind", {
      enum: ["link", "text", "player", "video", "release"],
    }).notNull(),
    position: integer("position").notNull(),
    visible: integer("visible", { mode: "boolean" }).notNull().default(true),
    config: text("config").notNull(),
    /**
     * An optional window the block is live in. Null means no limit on that
     * side. Checked when the public page renders, so a block appears and
     * disappears on time with no job running. `visible` still wins: a
     * hidden block stays hidden whatever its schedule says.
     */
    showFrom: integer("show_from", { mode: "timestamp" }),
    showUntil: integer("show_until", { mode: "timestamp" }),
  },
  (t) => [index("bio_block_page_idx").on(t.pageId, t.position)],
);

/** Kept apart from blocks: these render as an icon row, not a stack. */
export const bioSocial = sqliteTable(
  "bio_social",
  {
    id: text("id").primaryKey(),
    pageId: text("page_id")
      .notNull()
      .references(() => bioPage.id, { onDelete: "cascade" }),
    platform: text("platform").notNull(),
    url: text("url").notNull(),
    position: integer("position").notNull(),
  },
  (t) => [index("bio_social_page_idx").on(t.pageId, t.position)],
);

/**
 * Daily counters rather than a row per hit. Fine while traffic is small;
 * move to Workers Analytics Engine before a page takes off.
 */
export const bioView = sqliteTable(
  "bio_view",
  {
    pageId: text("page_id")
      .notNull()
      .references(() => bioPage.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.pageId, t.day] })],
);

export const bioClick = sqliteTable(
  "bio_click",
  {
    blockId: text("block_id")
      .notNull()
      .references(() => bioBlock.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.blockId, t.day] })],
);

/* ------------------------------------------------------------------ *
 * Press kit
 *
 * A release is the unit press people ask for: the record, its links, and
 * the files that go with it. Assets hang off the release rather than the
 * account, because that's how they're sent.
 * ------------------------------------------------------------------ */

/**
 * Reusable across releases — most accounts have one, a few have several
 * (a solo name, a band, a production alias). Names are unique per account
 * so picking from the list doesn't quietly create a second "Jonas Berg".
 */
export const artist = sqliteTable(
  "artist",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [uniqueIndex("artist_account_name_idx").on(t.accountId, t.name)],
);

/** `press_release` rather than `release`: RELEASE is SQL syntax. */
export const pressRelease = sqliteTable(
  "press_release",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    artistId: text("artist_id")
      .notNull()
      .references(() => artist.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    kind: text("kind", { enum: ["single", "ep", "album"] }).notNull(),
    /**
     * The public address, /kit/<slug>, built from artist and title.
     *
     * Set once and never regenerated: a renamed release keeps the link that
     * was already emailed to a journalist. Nullable only because releases
     * created before sharing existed have none until they're published.
     */
    slug: text("slug"),
    /** Off until the musician says otherwise. Unpublishing kills the link. */
    published: integer("published", { mode: "boolean" })
      .notNull()
      .default(false),
    publishedAt: integer("published_at", { mode: "timestamp" }),
    /** Smart link, Linkfire, Spotify — whatever they hand out. */
    url: text("url"),
    /**
     * A shared folder (Dropbox, Google Drive, WeTransfer…) for material the
     * musician keeps elsewhere. Shown on the kit beside the uploads, never
     * instead of them: files uploaded here are still the better experience.
     */
    filesUrl: text("files_url"),
    /** YYYY-MM-DD. Kept as text: a release date is a calendar date, and
     *  timezones have no business shifting it by a day. */
    releaseDate: text("release_date"),
    notes: text("notes"),
    /**
     * Self-tagged by the artist, for future SEO/discovery hub pages. Genre
     * and mood hold a JSON array of slugs (a small, curated vocabulary —
     * see lib/press/taxonomy.ts — not the free-tag pattern the Tutor
     * library uses, so a junction table would be more than this needs).
     */
    genre: text("genre"),
    country: text("country"),
    language: text("language"),
    city: text("city"),
    labelStatus: text("label_status"),
    /** Who fronts the release, from GENDERS in lib/press/taxonomy.ts. */
    gender: text("gender"),
    mood: text("mood"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    index("press_release_account_idx").on(t.accountId),
    uniqueIndex("press_release_slug_idx").on(t.slug),
  ],
);

/**
 * Every file attached to a release. One table rather than four: they differ
 * only by `kind`, and the alternative is four tables with identical columns
 * and four of every query.
 */
export const releaseAsset = sqliteTable(
  "release_asset",
  {
    id: text("id").primaryKey(),
    releaseId: text("release_id")
      .notNull()
      .references(() => pressRelease.id, { onDelete: "cascade" }),
    kind: text("kind", {
      enum: ["cover", "photo", "track", "document"],
    }).notNull(),
    r2Key: text("r2_key").notNull(),
    filename: text("filename").notNull(),
    contentType: text("content_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    /**
     * A name to show instead of the file name. Masters arrive called
     * "01 - The Last Light_DKT662200501_44k_-24b.wav", which is the right
     * name for an archive and the wrong one for a press page.
     */
    title: text("title"),
    /**
     * For photos this is the photographer credit, shown on the public kit
     * and offered as "set on all" in the editor. For other kinds it's free
     * text — track order, "radio edit", and so on.
     */
    caption: text("caption"),
    /**
     * Pixel dimensions, for images only. Filled the first time anyone needs
     * them rather than at upload, so photos uploaded before this existed get
     * them too — same lazy pattern as the resized variants.
     */
    width: integer("width"),
    height: integer("height"),
    position: integer("position").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [index("release_asset_release_idx").on(t.releaseId, t.kind, t.position)],
);

/* ------------------------------------------------------------------ *
 * Spotlight — editorial posts about releases, written by the platform
 * admin. The article borrows the release's cover and date rather than
 * copying them, so correcting a release corrects every post about it.
 * ------------------------------------------------------------------ */

export const spotlight = sqliteTable(
  "spotlight",
  {
    id: text("id").primaryKey(),
    /** One post per release: a second review of the same record is an edit. */
    releaseId: text("release_id")
      .notNull()
      .unique()
      .references(() => pressRelease.id, { onDelete: "cascade" }),
    /** The public URL is /spotlight/<slug>. */
    slug: text("slug").notNull(),
    headline: text("headline").notNull(),
    /** Plain text; blank lines separate paragraphs. */
    body: text("body").notNull(),
    /** Hearts, 1 to 6. */
    rating: integer("rating").notNull(),
    /**
     * Which press photo runs at the top. Nullable, and cleared rather than
     * cascading if that photo is deleted — losing the hero shouldn't take
     * the article with it.
     */
    headerAssetId: text("header_asset_id").references(() => releaseAsset.id, {
      onDelete: "set null",
    }),
    /**
     * Which part of the header photo stays visible when it's cropped to a
     * wide banner, as CSS object-position percentages. 50/50 is centred,
     * which is right until someone's head is in the top third.
     */
    headerFocusX: integer("header_focus_x").notNull().default(50),
    headerFocusY: integer("header_focus_y").notNull().default(50),
    /**
     * Lines picked for the Instagram stories, as a JSON array of strings,
     * without quotation marks (the stories add their own). Null for none.
     */
    quotes: text("quotes"),
    published: integer("published", { mode: "boolean" })
      .notNull()
      .default(false),
    publishedAt: integer("published_at", { mode: "timestamp" }),
    /**
     * Lets someone without an account see the piece before it's public —
     * generated once, on first request, not at creation. Null until then.
     */
    previewToken: text("preview_token"),
    /**
     * When the automatic emails to the release's owner went out. Each is
     * sent once: "planned" when the article is published ahead of a future
     * release date, "published" when it actually goes live (right away, or
     * on release day through the cron). Test sends from the admin page
     * don't touch these.
     */
    plannedEmailSentAt: integer("planned_email_sent_at", { mode: "timestamp" }),
    publishedEmailSentAt: integer("published_email_sent_at", { mode: "timestamp" }),
    /** The nudge to share again, a week after the published email. Once. */
    reminderEmailSentAt: integer("reminder_email_sent_at", { mode: "timestamp" }),
    /**
     * When the admin ticked off sharing the live article on social media:
     * the feed post and the story. The "For posting" column on the Spotlight
     * board holds a live article until both are set. Admin-only, like the
     * board itself; never shown to the release's owner.
     */
    socialPostDoneAt: integer("social_post_done_at", { mode: "timestamp" }),
    socialStoryDoneAt: integer("social_story_done_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    uniqueIndex("spotlight_slug_idx").on(t.slug),
    index("spotlight_published_idx").on(t.published, t.publishedAt),
    uniqueIndex("spotlight_preview_token_idx").on(t.previewToken),
  ],
);

/**
 * Discover pages (/discover/<slug>) that have gone live at least once. The
 * pages themselves are generated from release tags (lib/discover/pages.ts);
 * this only remembers which ones crossed the go-live line, so a page that
 * dips a little afterwards stays up instead of flickering in and out of
 * Google's index.
 */
export const discoverPage = sqliteTable("discover_page", {
  slug: text("slug").primaryKey(),
  liveSince: integer("live_since", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

/**
 * Releases the admin has looked at and decided not to write about.
 *
 * Its own table rather than a column on `press_release`: that row belongs to
 * the musician, and an editorial decision about their record is not theirs to
 * see. Deleting the row is how a skip is undone.
 */
export const spotlightSkip = sqliteTable("spotlight_skip", {
  releaseId: text("release_id")
    .primaryKey()
    .references(() => pressRelease.id, { onDelete: "cascade" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

/**
 * Releases the admin intends to write about: the "Planned" column on the
 * Spotlight board. Same shape and reasoning as spotlightSkip: an editorial
 * note about someone's record, kept off `press_release` because it isn't
 * theirs to see. Nothing outside the admin pages reads it; the musician
 * hears about a Spotlight only once an article is actually scheduled.
 */
export const spotlightPlan = sqliteTable("spotlight_plan", {
  releaseId: text("release_id")
    .primaryKey()
    .references(() => pressRelease.id, { onDelete: "cascade" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

/**
 * When the owner of a release was last emailed from the Spotlight board,
 * asking for what's missing from their press kit. One row per release,
 * overwritten on each send, so the board can say "Emailed 3 days ago" and
 * nobody gets nudged twice by accident.
 */
export const spotlightNudge = sqliteTable("spotlight_nudge", {
  releaseId: text("release_id")
    .primaryKey()
    .references(() => pressRelease.id, { onDelete: "cascade" }),
  sentAt: integer("sent_at", { mode: "timestamp" }).notNull(),
});

export type Spotlight = typeof spotlight.$inferSelect;

/* ------------------------------------------------------------------ *
 * Press kit analytics and coverage
 * ------------------------------------------------------------------ */

/**
 * What happened on a public kit, as daily counters rather than a row per
 * hit — same shape as the bio page's stats, and for the same reason: a
 * journalist scrubbing a track would otherwise write hundreds of rows.
 *
 * `assetId` is null for whole-page events (a visit, an outbound click) and
 * set for anything about one file.
 */
export const kitEvent = sqliteTable(
  "kit_event",
  {
    releaseId: text("release_id")
      .notNull()
      .references(() => pressRelease.id, { onDelete: "cascade" }),
    /** "" rather than null: a primary key column cannot be nullable. */
    assetId: text("asset_id").notNull().default(""),
    kind: text("kind", {
      enum: ["view", "play", "download", "photo", "link", "folder"],
    }).notNull(),
    day: text("day").notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.releaseId, t.assetId, t.kind, t.day] }),
    index("kit_event_release_idx").on(t.releaseId, t.day),
  ],
);

/**
 * Where a release was written about. Entered by hand: there is no reliable
 * way to discover a review, and the musician usually hears about it first.
 */
export const coverage = sqliteTable(
  "coverage",
  {
    id: text("id").primaryKey(),
    releaseId: text("release_id")
      .notNull()
      .references(() => pressRelease.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    /** Read from the page when it can be; editable either way. */
    title: text("title"),
    /** Publication or handle. Defaults to the link's domain. */
    outlet: text("outlet"),
    kind: text("kind", {
      enum: ["review", "feature", "interview", "playlist", "radio", "social", "other"],
    })
      .notNull()
      .default("other"),
    note: text("note"),
    /** YYYY-MM-DD, when it appeared. */
    publishedOn: text("published_on"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [index("coverage_release_idx").on(t.releaseId, t.publishedOn)],
);

export type Coverage = typeof coverage.$inferSelect;

export type Artist = typeof artist.$inferSelect;
export type PressRelease = typeof pressRelease.$inferSelect;
export type ReleaseAsset = typeof releaseAsset.$inferSelect;

/* ------------------------------------------------------------------ *
 * Setlists
 *
 * A gig is the event; its sets are the blocks of stage time; the songs
 * hang off a set. Durations are seconds throughout — minutes lose the
 * 3:45 that every song actually is.
 * ------------------------------------------------------------------ */

export const gig = sqliteTable(
  "gig",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** YYYY-MM-DD. A gig is on a date, not at an instant in UTC. */
    date: text("date"),
    location: text("location"),
    notes: text("notes"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [index("gig_account_idx").on(t.accountId, t.date)],
);

export const gigSet = sqliteTable(
  "gig_set",
  {
    id: text("id").primaryKey(),
    gigId: text("gig_id")
      .notNull()
      .references(() => gig.id, { onDelete: "cascade" }),
    /** "Set 1", or whatever they call it. */
    name: text("name").notNull(),
    /** How long this set is meant to run. The thing songs are measured against. */
    targetMinutes: integer("target_minutes").notNull().default(45),
    position: integer("position").notNull().default(0),
  },
  (t) => [index("gig_set_gig_idx").on(t.gigId, t.position)],
);

export const setSong = sqliteTable(
  "set_song",
  {
    id: text("id").primaryKey(),
    setId: text("set_id")
      .notNull()
      .references(() => gigSet.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    artist: text("artist"),
    /** Seconds. Null when nobody has timed it yet. */
    durationSeconds: integer("duration_seconds"),
    note: text("note"),
    position: integer("position").notNull().default(0),
  },
  (t) => [index("set_song_set_idx").on(t.setId, t.position)],
);

export type Gig = typeof gig.$inferSelect;
export type GigSet = typeof gigSet.$inferSelect;
export type SetSong = typeof setSong.$inferSelect;

/* ------------------------------------------------------------------ *
 * Ideas — the public suggestion board at /ideas
 * ------------------------------------------------------------------ */

export const idea = sqliteTable(
  "idea",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    detail: text("detail"),
    /** Both optional — an idea is worth having without a name attached. */
    name: text("name"),
    email: text("email"),
    area: text("area", { enum: ["platform", "link-in-bio", "tutor"] })
      .notNull()
      .default("platform"),
    status: text("status", {
      enum: ["new", "planned", "shipped", "declined"],
    })
      .notNull()
      .default("new"),
    /** Nothing reaches the public list until it has been read. */
    published: integer("published", { mode: "boolean" })
      .notNull()
      .default(false),
    /**
     * SHA-256 of the submitter's IP, for the per-hour submission cap in
     * lib/dal/ideas.ts. The address itself is never stored — this form is
     * open to the public and the addresses are of no use to us afterwards.
     */
    ipHash: text("ip_hash"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    index("idea_published_idx").on(t.published, t.createdAt),
    index("idea_ip_idx").on(t.ipHash, t.createdAt),
  ],
);

/**
 * One row per visitor per idea. The primary key is the dedupe — a second
 * vote from the same browser can't be written, whatever the application
 * layer believes.
 *
 * `voterKey` is an opaque id from a cookie, not an identity: clearing
 * cookies earns another vote. That's the deliberate trade for a button
 * anyone can press without an account, and `ipHash` is what keeps that
 * from scaling into ballot stuffing.
 */
export const ideaVote = sqliteTable(
  "idea_vote",
  {
    ideaId: text("idea_id")
      .notNull()
      .references(() => idea.id, { onDelete: "cascade" }),
    voterKey: text("voter_key").notNull(),
    ipHash: text("ip_hash"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    primaryKey({ columns: [t.ideaId, t.voterKey] }),
    index("idea_vote_ip_idx").on(t.ipHash, t.createdAt),
  ],
);

/* ------------------------------------------------------------------ *
 * Site analytics
 *
 * Counted without cookies, the way Plausible does it. A visitor is a
 * hash of a salt, their IP and their browser; the salt is random,
 * changes every day and is deleted soon after, so once it's gone not
 * even we can link a hash back to an address or to the day before.
 * The IP itself is never stored.
 * ------------------------------------------------------------------ */

/** One random salt per UTC day. Rows older than yesterday are deleted. */
export const analyticsSalt = sqliteTable("analytics_salt", {
  day: text("day").primaryKey(),
  salt: text("salt").notNull(),
});

/**
 * One row per page view. Row-level rather than daily counters, because
 * visits and unique visitors can't be summed from counters.
 *
 * A visit (session) is every view from the same visitor with no gap of
 * more than 30 minutes; `sessionId` is assigned when the view is written.
 */
export const pageView = sqliteTable(
  "page_view",
  {
    /** Made by the browser, so the follow-up beacon can find this row. */
    id: text("id").primaryKey(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    /** YYYY-MM-DD in UTC, for grouping without date maths in SQL. */
    day: text("day").notNull(),
    /** Path only, never the query string: preview links carry tokens. */
    path: text("path").notNull(),
    /** Set when the path is a published Spotlight article. */
    spotlightId: text("spotlight_id").references(() => spotlight.id, {
      onDelete: "set null",
    }),
    visitorHash: text("visitor_hash").notNull(),
    sessionId: text("session_id").notNull(),
    /** True for the first view of a visit, so entry pages are a filter away. */
    entry: integer("entry", { mode: "boolean" }).notNull().default(false),
    /** Host of an outside referrer; null for internal or direct. */
    referrer: text("referrer"),
    utmSource: text("utm_source"),
    utmMedium: text("utm_medium"),
    utmCampaign: text("utm_campaign"),
    /** ISO country code from Cloudflare. */
    country: text("country"),
    region: text("region"),
    city: text("city"),
    device: text("device", { enum: ["mobile", "tablet", "desktop"] }),
    browser: text("browser"),
    os: text("os"),
    /** Time the tab was visible and focused, reported when the reader leaves. */
    engagedMs: integer("engaged_ms").notNull().default(0),
    /** Furthest point scrolled, 0 to 100. */
    scrollDepth: integer("scroll_depth").notNull().default(0),
  },
  (t) => [
    index("page_view_day_idx").on(t.day),
    index("page_view_visitor_idx").on(t.visitorHash, t.createdAt),
    index("page_view_spotlight_idx").on(t.spotlightId, t.day),
  ],
);

/**
 * "What do you think about this" under a Spotlight article. One per
 * browser per article: `voterKey` is the same opaque cookie the Ideas
 * vote uses (lib/visitor.ts), issued on the first press and never on a
 * plain read. Pressing another face changes the answer.
 */
export const spotlightReaction = sqliteTable(
  "spotlight_reaction",
  {
    spotlightId: text("spotlight_id")
      .notNull()
      .references(() => spotlight.id, { onDelete: "cascade" }),
    voterKey: text("voter_key").notNull(),
    reaction: text("reaction", { enum: ["love", "great", "meh"] }).notNull(),
    /** For the per-address cap, as on idea_vote. */
    ipHash: text("ip_hash"),
    country: text("country"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    primaryKey({ columns: [t.spotlightId, t.voterKey] }),
    index("spotlight_reaction_ip_idx").on(t.ipHash, t.createdAt),
  ],
);


export type Idea = typeof idea.$inferSelect;

export type BioPage = typeof bioPage.$inferSelect;
export type BioBlock = typeof bioBlock.$inferSelect;
export type BioSocial = typeof bioSocial.$inferSelect;

export type Student = typeof student.$inferSelect;
export type Material = typeof material.$inferSelect;
export type LessonNote = typeof lessonNote.$inferSelect;
export type Tag = typeof tag.$inferSelect;
