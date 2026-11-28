import Link from "next/link";
import {
  PageHeader,
  actionPill,
  actionPillBrand,
  buttonQuiet,
  focusable,
} from "@/app/_components/ui";
import { requireAdmin } from "@/lib/auth";
import { todayIso } from "@/lib/clock";
import {
  listReleasesForBoard,
  listSpotlightsForPosting,
  type BoardRelease,
  type PostingSpotlight,
  type SocialKind,
} from "@/lib/dal/spotlight";
import { parseTagList } from "@/lib/press/taxonomy";
import { missingOf, readinessHref, readinessOf, type ReadinessItem } from "@/lib/spotlight/readiness";
import { planReleaseAction, skipReleaseAction, toggleSocialAction, unplanReleaseAction } from "../actions";

export const metadata = { title: "Spotlight board" };

const KIND_LABELS = { single: "Single", ep: "EP", album: "Album" } as const;

type Column = "needs-info" | "ready" | "planned";
type ColumnKey = Column | "posting";

const COLUMNS: { key: ColumnKey; title: string; body: string; dot: string }[] = [
  { key: "needs-info", title: "Needs info", body: "Missing a cover or a press photo.", dot: "bg-amber-400" },
  { key: "ready", title: "Ready", body: "The essentials are in. Plan it, or skip it.", dot: "bg-emerald-500" },
  { key: "planned", title: "Planned to write", body: "Your own list. The owner can't see it.", dot: "bg-brand-500" },
  { key: "posting", title: "For posting", body: "Live and waiting to be shared. Tick both to clear it.", dot: "bg-sky-500" },
];

type Card = {
  release: BoardRelease;
  items: ReadinessItem[];
  essentials: ReadinessItem[];
  extras: ReadinessItem[];
  column: Column;
};

function toCard(release: BoardRelease): Card {
  const items = readinessOf({
    hasCover: Boolean(release.coverAssetId),
    photoCount: release.photoCount,
    url: release.url,
    genre: parseTagList(release.genre),
    mood: parseTagList(release.mood),
    country: release.country,
    language: release.language,
    labelStatus: release.labelStatus,
    gender: release.gender,
  });
  // Ready means the essentials are in; the extras show, but don't hold it back.
  const { essentials, extras } = missingOf(items);
  const column: Column = release.planned ? "planned" : essentials.length > 0 ? "needs-info" : "ready";
  return { release, items, essentials, extras, column };
}

/** Days from `today` to `date`, both plain YYYY-MM-DD, without a timezone in sight. */
function daysUntil(date: string, today: string) {
  const day = (value: string) => Date.UTC(...(value.split("-").map(Number) as [number, number, number]));
  return Math.round((day(date) - day(today)) / 86_400_000);
}

function formatDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(
    new Date(year, month - 1, day),
  );
}

/** Coming soonest first, then the undated, then the ones already out (newest first). */
function byDate(today: string) {
  const rank = (date: string | null) => (date === null ? 1 : date >= today ? 0 : 2);
  return (a: Card, b: Card) => {
    const ra = rank(a.release.releaseDate);
    const rb = rank(b.release.releaseDate);
    if (ra !== rb) return ra - rb;
    const da = a.release.releaseDate ?? "";
    const db = b.release.releaseDate ?? "";
    return ra === 2 ? db.localeCompare(da) : da.localeCompare(db);
  };
}

function DateChip({ date, today }: { date: string | null; today: string }) {
  if (!date) return <span className="text-xs text-faint">No release date</span>;
  const days = daysUntil(date, today);
  const label =
    days === 0 ? "Out today" : days > 0 ? `Out ${formatDate(date)} · in ${days} day${days === 1 ? "" : "s"}` : `Out since ${formatDate(date)}`;
  const urgent = days >= 0 && days <= 14;
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        urgent ? "bg-rose-500/12 text-rose-700" : days < 0 ? "bg-surface-muted text-muted" : "bg-brand-500/10 text-brand-700"
      }`}
    >
      {label}
    </span>
  );
}

function MissingChips({ releaseId, items, label, strong }: { releaseId: string; items: ReadinessItem[]; label: string; strong: boolean }) {
  if (items.length === 0) return null;
  return (
    <div className="mt-2">
      <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">{label}</p>
      <ul className="mt-1 flex flex-wrap gap-1">
        {items.map((item) => (
          <li key={item.key}>
            <Link
              href={readinessHref(releaseId, item)}
              className={`inline-flex rounded-full border border-dashed px-2 py-0.5 text-[11px] hover:text-foreground ${focusable} ${
                strong ? "border-amber-500/60 text-amber-800 hover:border-amber-600" : "border-line text-muted hover:border-line-strong"
              }`}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function daysAgo(date: Date) {
  const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  return days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
}

/** When the owner was last asked for what's missing, or that they haven't been. */
function EmailedChip({ sentAt }: { sentAt: Date | null }) {
  if (!sentAt) {
    return <span className="inline-flex whitespace-nowrap rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-semibold text-muted">Not emailed yet</span>;
  }
  const exact = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(sentAt);
  return (
    <span
      title={new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short" }).format(sentAt)}
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-brand-500/10 px-2 py-0.5 text-[11px] font-semibold text-brand-700"
    >
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-3 w-3">
        <rect x="3" y="4.5" width="14" height="11" rx="2" stroke="currentColor" strokeWidth="1.6" />
        <path d="m3.5 6 6.5 5 6.5-5" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
      Emailed {daysAgo(sentAt)} · {exact}
    </span>
  );
}

function BoardCard({ card, today }: { card: Card; today: string }) {
  const { release, items, essentials, extras, column } = card;
  const missing = essentials.length + extras.length;
  const done = items.length - missing;

  return (
    <li className="rounded-3xl border border-line bg-surface p-4 shadow-soft">
      <div className="flex items-start gap-3">
        {release.coverAssetId ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/spotlight/image/${release.coverAssetId}?size=sm`}
            alt=""
            className="h-14 w-14 shrink-0 rounded-2xl object-cover"
          />
        ) : (
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-dashed border-line text-[10px] text-faint">
            No art
          </span>
        )}
        <div className="min-w-0 flex-1">
          <Link
            href={`/press/${release.id}`}
            className={`block truncate rounded text-sm font-semibold text-foreground hover:text-brand-700 ${focusable}`}
          >
            {release.title}
          </Link>
          <p className="truncate text-xs text-muted">
            {release.artistName} · {KIND_LABELS[release.kind]}
          </p>
          <p className="truncate text-[11px] text-faint">{release.ownerEmail}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <DateChip date={release.releaseDate} today={today} />
        {(missing > 0 || release.nudgedAt) && <EmailedChip sentAt={release.nudgedAt} />}
      </div>

      {missing > 0 && (
        <div className="mt-3">
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-muted">
              <div className="h-full rounded-full bg-brand-500" style={{ width: `${(done / items.length) * 100}%` }} />
            </div>
            <span className="text-[11px] font-semibold tabular-nums text-muted">
              {done}/{items.length}
            </span>
          </div>
          <MissingChips releaseId={release.id} items={essentials} label="Needed" strong />
          <MissingChips releaseId={release.id} items={extras} label="Extras" strong={false} />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {column === "ready" && (
          <form action={planReleaseAction}>
            <input type="hidden" name="releaseId" value={release.id} />
            <button className={actionPillBrand}>Plan</button>
          </form>
        )}
        {column === "planned" && (
          <>
            <Link href={`/account/spotlight/new?release=${release.id}`} className={actionPillBrand}>
              Write
            </Link>
            <form action={unplanReleaseAction}>
              <input type="hidden" name="releaseId" value={release.id} />
              <button className={actionPill}>Unplan</button>
            </form>
          </>
        )}
        {missing > 0 && (
          <Link href={`/account/spotlight/board/email/${release.id}`} className={actionPill}>
            Email
          </Link>
        )}
        <form action={skipReleaseAction} className="ml-auto">
          <input type="hidden" name="releaseId" value={release.id} />
          <button className={actionPill}>Skip</button>
        </form>
      </div>
    </li>
  );
}

/** The day an article went live: its release date, or the day it was published if that came later. */
function liveDate(spotlight: PostingSpotlight) {
  const published = spotlight.publishedAt ? spotlight.publishedAt.toISOString().slice(0, 10) : null;
  const release = spotlight.releaseDate;
  if (!release) return published;
  if (!published) return release;
  return published > release ? published : release;
}

function LiveChip({ date, today }: { date: string | null; today: string }) {
  if (!date) return null;
  const days = daysUntil(today, date);
  const label = days <= 0 ? "Live today" : `Live since ${formatDate(date)}`;
  const overdue = days >= 3;
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        overdue ? "bg-rose-500/12 text-rose-700" : "bg-emerald-500/10 text-emerald-700"
      }`}
    >
      {label}
    </span>
  );
}

function SocialBox({ spotlightId, kind, done }: { spotlightId: string; kind: SocialKind; done: boolean }) {
  const label = kind === "post" ? "Post" : "Story";
  return (
    <form action={toggleSocialAction} className="flex-1">
      <input type="hidden" name="spotlightId" value={spotlightId} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="done" value={done ? "0" : "1"} />
      <button
        role="checkbox"
        aria-checked={done}
        className={`flex w-full items-center gap-2 rounded-2xl border px-3 py-2 text-sm font-semibold transition-colors ${focusable} ${
          done
            ? "border-brand-500/30 bg-brand-500/10 text-brand-700"
            : "border-line bg-surface text-foreground hover:border-line-strong"
        }`}
      >
        <span
          aria-hidden="true"
          className={`grid h-4 w-4 shrink-0 place-items-center rounded-md border ${
            done ? "border-brand-600 bg-brand-600 text-white" : "border-line-strong bg-surface"
          }`}
        >
          {done && (
            <svg viewBox="0 0 16 16" fill="none" className="h-3 w-3">
              <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </span>
        {label}
      </button>
    </form>
  );
}

function PostingCard({ spotlight, today }: { spotlight: PostingSpotlight; today: string }) {
  return (
    <li className="rounded-3xl border border-line bg-surface p-4 shadow-soft">
      <div className="flex items-start gap-3">
        {spotlight.coverAssetId ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/spotlight/image/${spotlight.coverAssetId}?size=sm`}
            alt=""
            className="h-14 w-14 shrink-0 rounded-2xl object-cover"
          />
        ) : (
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-dashed border-line text-[10px] text-faint">
            No art
          </span>
        )}
        <div className="min-w-0 flex-1">
          <Link
            href={`/account/spotlight/${spotlight.id}`}
            className={`block truncate rounded text-sm font-semibold text-foreground hover:text-brand-700 ${focusable}`}
          >
            {spotlight.releaseTitle}
          </Link>
          <p className="truncate text-xs text-muted">
            {spotlight.artistName} · {KIND_LABELS[spotlight.releaseKind]}
          </p>
          <p className="truncate text-[11px] text-faint">{spotlight.ownerEmail}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <LiveChip date={liveDate(spotlight)} today={today} />
      </div>

      <div className="mt-4 flex gap-2">
        <SocialBox spotlightId={spotlight.id} kind="post" done={spotlight.socialPostDoneAt !== null} />
        <SocialBox spotlightId={spotlight.id} kind="story" done={spotlight.socialStoryDoneAt !== null} />
      </div>
    </li>
  );
}

/**
 * Every press kit still waiting for a Spotlight decision, as a board. The
 * first two columns follow the kit's own data; Planned is the admin's tag.
 * A card leaves the board when an article is written or it's skipped. Once
 * that article is live it comes back under For posting, until it's been
 * shared as both a feed post and a story.
 */
export default async function SpotlightBoardPage() {
  await requireAdmin("/account/spotlight/board");
  const [releases, posting, today] = await Promise.all([listReleasesForBoard(), listSpotlightsForPosting(), todayIso()]);
  const cards = releases.map(toCard).sort(byDate(today));

  return (
    // Full width: four columns don't fit the dashboard's usual reading width.
    <div data-page-width="wide">
      <PageHeader
        title="Spotlight board"
        subtitle={`${cards.length} press kit${cards.length === 1 ? "" : "s"} waiting, ${posting.length} article${posting.length === 1 ? "" : "s"} to share. A kit leaves the board once it's written or skipped, and its article comes back here when it goes live.`}
        action={
          <Link className={buttonQuiet} href="/account/spotlight">
            ← Spotlight
          </Link>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((column) => {
          const inColumn = column.key === "posting" ? posting : cards.filter((card) => card.column === column.key);
          return (
            <section key={column.key} aria-labelledby={`col-${column.key}`} className="rounded-4xl bg-surface-muted/60 p-3">
              <div className="px-2 pb-3 pt-1">
                <h2 id={`col-${column.key}`} className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${column.dot}`} />
                  {column.title}
                  <span className="rounded-full bg-surface px-2 py-0.5 text-xs tabular-nums text-muted">{inColumn.length}</span>
                </h2>
                <p className="mt-1 text-xs text-muted">{column.body}</p>
              </div>
              {inColumn.length === 0 ? (
                <p className="rounded-3xl border border-dashed border-line px-4 py-8 text-center text-xs text-faint">Nothing here</p>
              ) : (
                <ul className="space-y-3">
                  {column.key === "posting"
                    ? posting.map((spotlight) => <PostingCard key={spotlight.id} spotlight={spotlight} today={today} />)
                    : cards
                        .filter((card) => card.column === column.key)
                        .map((card) => <BoardCard key={card.release.id} card={card} today={today} />)}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
