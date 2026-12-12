import "server-only";
import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import { analyticsSalt, pageView, spotlight, spotlightReaction } from "@/db/schema";
import { newId } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import type { Device } from "@/lib/analytics/user-agent";

/**
 * Site-wide page views, counted without cookies. See the schema comment on
 * `page_view` for what a visitor and a visit are.
 */

/** A gap longer than this starts a new visit — the usual analytics default. */
const VISIT_GAP_MS = 30 * 60 * 1000;
/** Reports of time on page are capped: a tab left open all night isn't reading. */
const MAX_ENGAGED_MS = 30 * 60 * 1000;

/* ------------------------------- recording ------------------------------ */

function isoDay(date: Date) {
  return date.toISOString().slice(0, 10);
}

async function sha256Hex(value: string) {
  const bits = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Today's salt, made on the first view of the day. Making it is also when
 * old ones are dropped: yesterday's is kept so the moment past midnight
 * doesn't race, anything earlier is deleted and with it any way back from
 * a stored hash to an address.
 */
async function saltFor(day: string, yesterday: string) {
  const db = await getDb();
  const [found] = await db
    .select({ salt: analyticsSalt.salt })
    .from(analyticsSalt)
    .where(eq(analyticsSalt.day, day))
    .limit(1);
  if (found) return found.salt;

  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const fresh = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  await db.insert(analyticsSalt).values({ day, salt: fresh }).onConflictDoNothing();
  await db.delete(analyticsSalt).where(lt(analyticsSalt.day, yesterday));

  // Another request may have won the insert; theirs is the one to use.
  const [stored] = await db
    .select({ salt: analyticsSalt.salt })
    .from(analyticsSalt)
    .where(eq(analyticsSalt.day, day))
    .limit(1);
  return stored?.salt ?? fresh;
}

export async function recordPageView(input: {
  id: string;
  path: string;
  spotlightId: string | null;
  referrer: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  ip: string;
  userAgent: string;
  host: string;
  country: string | null;
  region: string | null;
  city: string | null;
  device: Device;
  browser: string;
  os: string;
}) {
  const db = await getDb();
  const now = new Date();
  const day = isoDay(now);
  const salt = await saltFor(day, isoDay(new Date(now.getTime() - 86_400_000)));
  const visitorHash = (
    await sha256Hex(`${salt}|${input.ip}|${input.userAgent}|${input.host}`)
  ).slice(0, 32);

  const [last] = await db
    .select({ sessionId: pageView.sessionId, createdAt: pageView.createdAt })
    .from(pageView)
    .where(eq(pageView.visitorHash, visitorHash))
    .orderBy(desc(pageView.createdAt))
    .limit(1);

  const continuing = last && now.getTime() - last.createdAt.getTime() < VISIT_GAP_MS;

  await db
    .insert(pageView)
    .values({
      id: input.id,
      createdAt: now,
      day,
      path: input.path,
      spotlightId: input.spotlightId,
      visitorHash,
      sessionId: continuing ? last.sessionId : newId(),
      entry: !continuing,
      referrer: input.referrer,
      utmSource: input.utmSource,
      utmMedium: input.utmMedium,
      utmCampaign: input.utmCampaign,
      country: input.country,
      region: input.region,
      city: input.city,
      device: input.device,
      browser: input.browser,
      os: input.os,
    })
    // The id comes from the browser, so a replayed beacon is a no-op.
    .onConflictDoNothing();
}

/**
 * Time on page and scroll depth, reported as the reader leaves (and again
 * if they come back to the tab). Both only ever grow, so a late or repeated
 * report can't shrink what's there. A view older than a day is left alone.
 */
export async function recordEngagement(input: {
  id: string;
  engagedMs: number;
  scrollDepth: number;
}) {
  const db = await getDb();
  const engaged = Math.max(0, Math.min(MAX_ENGAGED_MS, Math.round(input.engagedMs)));
  const depth = Math.max(0, Math.min(100, Math.round(input.scrollDepth)));

  await db
    .update(pageView)
    .set({
      engagedMs: sql`max(${pageView.engagedMs}, ${engaged})`,
      scrollDepth: sql`max(${pageView.scrollDepth}, ${depth})`,
    })
    .where(
      and(
        eq(pageView.id, input.id),
        gte(pageView.createdAt, new Date(Date.now() - 86_400_000)),
      ),
    );
}

/* -------------------------------- reading ------------------------------- */

/*
 * Admin only (/account/analytics). Visitor hashes change every day, so a
 * count of distinct visitors over a range is the sum of each day's — the
 * same thing a cookieless tool reports.
 */

export type Row = { label: string; value: number };

export async function getSiteAnalytics(since: string) {
  const db = await getDb();
  const inRange = gte(pageView.day, since);

  const [totals] = await db
    .select({
      views: sql<number>`count(*)`.mapWith(Number),
      visitors: sql<number>`count(distinct ${pageView.visitorHash})`.mapWith(Number),
      visits: sql<number>`count(distinct ${pageView.sessionId})`.mapWith(Number),
      avgEngagedMs: sql<number>`coalesce(avg(nullif(${pageView.engagedMs}, 0)), 0)`.mapWith(
        Number,
      ),
    })
    .from(pageView)
    .where(inRange);

  // A bounce is a visit of exactly one view.
  const [bounce] = await db
    .select({
      single: sql<number>`coalesce(sum(case when n = 1 then 1 else 0 end), 0)`.mapWith(Number),
    })
    .from(
      db
        .select({ n: sql<number>`count(*)`.as("n") })
        .from(pageView)
        .where(inRange)
        .groupBy(pageView.sessionId)
        .as("visits"),
    );

  const daily = await db
    .select({
      day: pageView.day,
      views: sql<number>`count(*)`.mapWith(Number),
      visitors: sql<number>`count(distinct ${pageView.visitorHash})`.mapWith(Number),
    })
    .from(pageView)
    .where(inRange)
    .groupBy(pageView.day);

  const pages = await db
    .select({
      label: pageView.path,
      value: sql<number>`count(*)`.mapWith(Number),
      visitors: sql<number>`count(distinct ${pageView.visitorHash})`.mapWith(Number),
    })
    .from(pageView)
    .where(inRange)
    .groupBy(pageView.path)
    .orderBy(desc(sql`count(*)`))
    .limit(15);

  /** One row per visit, counted at its first view. */
  async function byEntry(column: typeof pageView.referrer | typeof pageView.utmSource) {
    return db
      .select({
        label: sql<string>`coalesce(${column}, 'Direct')`,
        value: sql<number>`count(*)`.mapWith(Number),
      })
      .from(pageView)
      .where(and(inRange, eq(pageView.entry, true)))
      .groupBy(sql`1`)
      .orderBy(desc(sql`count(*)`))
      .limit(10);
  }

  async function byVisitor(column: typeof pageView.country | typeof pageView.device | typeof pageView.browser | typeof pageView.os) {
    return db
      .select({
        label: sql<string>`coalesce(${column}, 'Unknown')`,
        value: sql<number>`count(distinct ${pageView.visitorHash})`.mapWith(Number),
      })
      .from(pageView)
      .where(inRange)
      .groupBy(sql`1`)
      .orderBy(desc(sql`2`))
      .limit(10);
  }

  const [referrers, campaigns, countries, devices, browsers, systems] = await Promise.all([
    byEntry(pageView.referrer),
    byEntry(pageView.utmSource),
    byVisitor(pageView.country),
    byVisitor(pageView.device),
    byVisitor(pageView.browser),
    byVisitor(pageView.os),
  ]);

  return {
    totals: {
      ...totals,
      bounceRate: totals.visits ? bounce.single / totals.visits : 0,
    },
    daily,
    pages,
    referrers,
    // Only worth a list when someone has tagged a link.
    campaigns: campaigns.filter((row) => row.label !== "Direct"),
    countries,
    devices,
    browsers,
    systems,
  };
}

export type ReactionCounts = { love: number; great: number; meh: number };

/**
 * Per article: reads in the range, plus every reaction ever given (they're
 * few, and an article's verdict doesn't expire with the window).
 */
export async function getSpotlightAnalytics(since: string) {
  const db = await getDb();

  const reads = await db
    .select({
      spotlightId: pageView.spotlightId,
      views: sql<number>`count(*)`.mapWith(Number),
      visitors: sql<number>`count(distinct ${pageView.visitorHash})`.mapWith(Number),
      avgEngagedMs: sql<number>`coalesce(avg(nullif(${pageView.engagedMs}, 0)), 0)`.mapWith(
        Number,
      ),
      avgScroll: sql<number>`coalesce(avg(nullif(${pageView.scrollDepth}, 0)), 0)`.mapWith(
        Number,
      ),
    })
    .from(pageView)
    .where(and(gte(pageView.day, since), sql`${pageView.spotlightId} is not null`))
    .groupBy(pageView.spotlightId);

  const reactions = await getReactionCounts();

  const articles = await db
    .select({ id: spotlight.id, slug: spotlight.slug, headline: spotlight.headline })
    .from(spotlight)
    .where(eq(spotlight.published, true));

  const readsById = new Map(reads.map((row) => [row.spotlightId, row]));
  return articles
    .map((article) => {
      const read = readsById.get(article.id);
      return {
        ...article,
        views: read?.views ?? 0,
        visitors: read?.visitors ?? 0,
        avgEngagedMs: read?.avgEngagedMs ?? 0,
        avgScroll: read?.avgScroll ?? 0,
        reactions: reactions.get(article.id) ?? { love: 0, great: 0, meh: 0 },
      };
    })
    .filter((row) => row.views > 0 || sumReactions(row.reactions) > 0)
    .sort((a, b) => b.views - a.views);
}

export function sumReactions(counts: ReactionCounts) {
  return counts.love + counts.great + counts.meh;
}

/** Reaction totals for every article, all time. */
export async function getReactionCounts() {
  const db = await getDb();
  const rows = await db
    .select({
      spotlightId: spotlightReaction.spotlightId,
      reaction: spotlightReaction.reaction,
      count: sql<number>`count(*)`.mapWith(Number),
    })
    .from(spotlightReaction)
    .groupBy(spotlightReaction.spotlightId, spotlightReaction.reaction);

  const byArticle = new Map<string, ReactionCounts>();
  for (const row of rows) {
    const counts = byArticle.get(row.spotlightId) ?? { love: 0, great: 0, meh: 0 };
    counts[row.reaction] = row.count;
    byArticle.set(row.spotlightId, counts);
  }
  return byArticle;
}

/** All-time reads per article, for the admin Spotlight list. */
export async function getSpotlightViewCounts() {
  const db = await getDb();
  const rows = await db
    .select({
      spotlightId: pageView.spotlightId,
      views: sql<number>`count(*)`.mapWith(Number),
    })
    .from(pageView)
    .where(sql`${pageView.spotlightId} is not null`)
    .groupBy(pageView.spotlightId);
  return new Map(rows.map((row) => [row.spotlightId as string, row.views]));
}
