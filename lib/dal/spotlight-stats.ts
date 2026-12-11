import "server-only";
import { eq, sql } from "drizzle-orm";
import { artist, pressRelease, spotlight, spotlightSkip } from "@/db/schema";
import { todayIso } from "@/lib/clock";
import { getDb } from "@/lib/db";
import { GENDERS, GENRES, LABEL_STATUSES, LANGUAGES } from "@/lib/press/taxonomy";

/**
 * The numbers behind /spotlight/transparency.
 *
 * This reads across every account, like the admin board does, but it is
 * reachable from a public page. So nothing row-level leaves this module:
 * the page gets counts only. Which release was skipped, or is still
 * waiting, is an editorial note about someone's record and is never
 * returned one by one — only folded into a total.
 *
 * "Featured" means publicly visible: published and released. An article
 * approved ahead of its release date counts as in progress until the day,
 * so the totals never hint at a piece before it's out.
 *
 * Every release counts as a submission, whoever made the kit: the older
 * ones were set up by the admin for musicians who had no account yet.
 */

export type Outcome = "featured" | "in-progress" | "passed" | "waiting";

export type Breakdown = {
  value: string;
  label: string;
  /** Releases submitted with this value. */
  submitted: number;
  /** Live Spotlights with this value. */
  featured: number;
};

const NOT_TAGGED = { value: "none", label: "Not tagged" };

export async function getSpotlightTransparency() {
  const db = await getDb();
  const today = await todayIso();

  const rows = await db
    .select({
      artistName: artist.name,
      kind: pressRelease.kind,
      releaseDate: pressRelease.releaseDate,
      genre: pressRelease.genre,
      language: pressRelease.language,
      labelStatus: pressRelease.labelStatus,
      gender: pressRelease.gender,
      rating: spotlight.rating,
      articlePublished: spotlight.published,
      publishedAt: spotlight.publishedAt,
      skipped: sql<number>`exists (
        select 1 from ${spotlightSkip} where ${spotlightSkip.releaseId} = ${pressRelease.id}
      )`.mapWith(Boolean),
    })
    .from(pressRelease)
    .innerJoin(artist, eq(artist.id, pressRelease.artistId))
    .leftJoin(spotlight, eq(spotlight.releaseId, pressRelease.id));

  const releases = rows.map((row) => {
    const live =
      row.rating !== null &&
      Boolean(row.articlePublished) &&
      (row.releaseDate === null || row.releaseDate <= today);
    const outcome: Outcome = live
      ? "featured"
      : row.rating !== null
        ? "in-progress"
        : row.skipped
          ? "passed"
          : "waiting";
    return { ...row, outcome, genres: parseTags(row.genre) };
  });

  const featured = releases.filter((r) => r.outcome === "featured");
  const count = (outcome: Outcome) => releases.filter((r) => r.outcome === outcome).length;

  const submittedOutcomes = {
    featured: featured.length,
    inProgress: count("in-progress"),
    passed: count("passed"),
    waiting: count("waiting"),
  };
  const decided = submittedOutcomes.featured + submittedOutcomes.passed;

  /** Counts per option, in the taxonomy's own order, plus "Not tagged". */
  function breakdown(
    options: readonly { value: string; label: string }[],
    valuesOf: (r: (typeof releases)[number]) => string[],
  ): Breakdown[] {
    const list = [...options, NOT_TAGGED].map((option) => ({
      ...option,
      submitted: 0,
      featured: 0,
    }));
    const byValue = new Map(list.map((entry) => [entry.value, entry]));
    for (const r of releases) {
      const values = valuesOf(r);
      for (const value of values.length > 0 ? values : ["none"]) {
        const entry = byValue.get(value);
        if (!entry) continue;
        entry.submitted++;
        if (r.outcome === "featured") entry.featured++;
      }
    }
    return list.filter((entry) => entry.submitted > 0 || entry.featured > 0);
  }

  const ratings = [1, 2, 3, 4, 5, 6].map((hearts) => ({
    hearts,
    count: featured.filter((r) => r.rating === hearts).length,
  }));

  return {
    totals: {
      featured: featured.length,
      // By name, not by row: an artist whose kits sit under two accounts
      // has two artist rows, and is still one artist.
      artists: new Set(featured.map((r) => r.artistName.trim().toLowerCase())).size,
      submitted: releases.length,
    },
    submittedOutcomes,
    /** Share of submissions we've decided on that got a Spotlight. Null before the first decision. */
    acceptRate: decided > 0 ? submittedOutcomes.featured / decided : null,
    /** Share of all submissions that got a Spotlight, undecided ones included. */
    coverageRate: releases.length > 0 ? featured.length / releases.length : null,
    gender: breakdown(GENDERS, (r) => (r.gender ? [r.gender] : [])),
    genre: breakdown(GENRES, (r) => r.genres),
    language: breakdown(LANGUAGES, (r) => (r.language ? [r.language] : [])),
    label: breakdown(LABEL_STATUSES, (r) => (r.labelStatus ? [r.labelStatus] : [])),
    kind: breakdown(
      [
        { value: "single", label: "Singles" },
        { value: "ep", label: "EPs" },
        { value: "album", label: "Albums" },
      ],
      (r) => [r.kind],
    ),
    ratings,
    months: monthly(featured.map((r) => r.publishedAt).filter((d): d is Date => d !== null), today),
  };
}

export type SpotlightTransparency = Awaited<ReturnType<typeof getSpotlightTransparency>>;

function parseTags(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

/** Articles that went live per month, for the twelve months up to today. */
function monthly(dates: Date[], today: string) {
  const [year, month] = today.split("-").map(Number);
  const months: { key: string; label: string; count: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(year, month - 1 - i, 1));
    const key = d.toISOString().slice(0, 7);
    const label = d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" });
    months.push({ key, label, count: 0 });
  }
  const byKey = new Map(months.map((m) => [m.key, m]));
  for (const date of dates) {
    const entry = byKey.get(date.toISOString().slice(0, 7));
    if (entry) entry.count++;
  }
  return months;
}
