import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Hearts } from "@/app/_components/hearts";
import { SiteFooter, SiteHeader } from "@/app/_components/site-header";
import { MoreSpotlights } from "./_components/more-spotlights";
import { DiscoverLinks } from "./_components/discover-links";
import { getDiscoverPagesForArticle } from "@/lib/discover";
import { BadgeBox } from "./_components/badge-box";
import { ReactionBox } from "./_components/reaction-box";
import { ShareBox } from "./_components/share-box";
import {
  button,
  container,
  containerNarrow,
  focusable,
} from "@/app/_components/ui";
import { getAccount, isAdmin } from "@/lib/auth";
import { todayIso } from "@/lib/clock";
import {
  getPublishedSpotlight,
  getSpotlightByPreviewToken,
  getSpotlightBySlugForAdmin,
  isSpotlightOwner,
  listRelatedSpotlights,
} from "@/lib/dal/spotlight";
import { getReaction } from "@/lib/dal/spotlight-reactions";
import { MAX_RATING } from "@/lib/spotlight/slug";
import { getVoterKey } from "@/lib/visitor";
import {
  SPOTLIGHT_AUTHOR,
  authorPath,
  authorSchema,
  trenodoPublisherSchema,
} from "@/lib/authors";

export const dynamic = "force-dynamic";

const KIND_LABELS = { single: "Single", ep: "EP", album: "Album" } as const;

function formatDate(value: string | null) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

/**
 * Published for everyone; drafts for the admin only, so "Preview" in the
 * editor opens the real page at its real URL instead of an approximation.
 * A third way in, for someone with a shared preview link but no account —
 * the whole point of that link is showing something not public yet, so it
 * isn't gated on release date or published status at all.
 */
async function findArticle(slug: string, previewToken?: string) {
  const published = await getPublishedSpotlight(slug);
  if (published) return { article: published, mode: "published" as const };

  const account = await getAccount();
  if (account && (await isAdmin(account))) {
    const draft = await getSpotlightBySlugForAdmin(slug);
    if (draft) return { article: draft, mode: "admin-draft" as const };
  }

  if (previewToken) {
    const preview = await getSpotlightByPreviewToken(slug, previewToken);
    if (preview) return { article: preview, mode: "shared-preview" as const };
  }

  return null;
}

/**
 * The badge box is for the artist, not for every reader: anyone with the
 * preview link (the email to the owner carries it), the signed-in owner of
 * the press kit, or an admin. The badge images themselves stay public, or
 * they couldn't be embedded on the artist's site.
 */
async function canSeeBadges(
  article: { id: string; slug: string },
  previewToken: string | undefined,
) {
  if (previewToken && (await getSpotlightByPreviewToken(article.slug, previewToken))) {
    return true;
  }
  // A public page must never fail because of this extra: if the session
  // check errors or times out, the reader just doesn't see the badge box.
  try {
    const account = await getAccount();
    if (!account) return false;
    if (await isSpotlightOwner(article.id, account.id)) return true;
    return await isAdmin(account);
  } catch {
    return false;
  }
}

/** A side dish like the rest: if it fails, the box just starts blank. */
async function myReaction(spotlightId: string) {
  try {
    const voterKey = await getVoterKey();
    return voterKey ? await getReaction(spotlightId, voterKey) : null;
  } catch {
    return null;
  }
}

function previewTokenFrom(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/spotlight/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const { preview } = await searchParams;
  const found = await findArticle(slug, previewTokenFrom(preview));
  if (!found) return { title: "Not found | Trenodo" };

  const { article } = found;
  const description = `${article.releaseTitle} by ${article.artistName}`;
  return {
    title: `${article.headline} | Trenodo Spotlight`,
    description,
    alternates: {
      canonical: `/spotlight/${article.slug}`,
    },
    openGraph: {
      title: article.headline,
      description,
      url: `/spotlight/${article.slug}`,
      siteName: "Trenodo",
      type: "article",
      publishedTime: (article.publishedAt ?? article.createdAt).toISOString(),
      images: article.headerAssetId ?? article.coverAssetId
        ? [`/spotlight/image/${article.headerAssetId ?? article.coverAssetId}?size=md`]
        : undefined,
    },
  };
}

export default async function SpotlightArticlePage({
  params,
  searchParams,
}: PageProps<"/spotlight/[slug]">) {
  const { slug } = await params;
  const { preview } = await searchParams;

  const found = await findArticle(slug, previewTokenFrom(preview));
  if (!found) notFound();

  const { article, mode } = found;
  const isDraft = mode !== "published";
  const previewToken = previewTokenFrom(preview);

  // A shared-preview visitor has no session at all, so the image route
  // needs the same token passed along to resolve their header/cover.
  function imageUrl(assetId: string, size: "md" | "lg") {
    const params = new URLSearchParams({ size });
    if (mode === "shared-preview" && previewToken) {
      params.set("preview", previewToken);
    }
    return `/spotlight/image/${assetId}?${params}`;
  }

  const hero = article.headerAssetId ?? article.coverAssetId;
  // Only a chosen header is framed by hand; a cover standing in for one is
  // square and has nothing to crop away.
  const heroPosition = article.headerAssetId
    ? `${article.headerFocusX}% ${article.headerFocusY}%`
    : "50% 50%";
  const released = formatDate(article.releaseDate);
  const [related, showBadges, discover, reaction] = await Promise.all([
    listRelatedSpotlights(article.id),
    // The badge images only answer for published articles.
    mode === "published" ? canSeeBadges(article, previewToken) : false,
    // A side dish: if it fails, the article still serves.
    mode === "published"
      ? getDiscoverPagesForArticle(article.id).catch(() => [])
      : [],
    // What this browser answered before, if it has. Most readers carry no
    // cookie, so this is usually no query at all.
    mode === "published" ? myReaction(article.id) : null,
  ]);

  // Both are plain YYYY-MM-DD, so a string compare is a date compare — and
  // it can't be knocked a day out by a timezone the way parsing would.
  const today = await todayIso();
  const upcoming = article.releaseDate !== null && today < article.releaseDate;

  // Blank lines separate paragraphs — the editor is a plain textarea, so
  // this is the whole of the formatting contract.
  const paragraphs = article.body
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);

  // Mirrors what's on the page — the same headline, the same paragraphs,
  // the same rating out of the site's real MAX_RATING — never rewritten
  // for the schema.
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Review",
        headline: article.headline,
        url: `https://trenodo.com/spotlight/${article.slug}`,
        datePublished: (article.publishedAt ?? article.createdAt).toISOString(),
        author: authorSchema(SPOTLIGHT_AUTHOR),
        publisher: trenodoPublisherSchema,
        reviewBody: paragraphs.join("\n\n"),
        reviewRating: {
          "@type": "Rating",
          ratingValue: article.rating,
          bestRating: MAX_RATING,
          worstRating: 1,
        },
        itemReviewed: {
          "@type": "MusicRelease",
          name: article.releaseTitle,
          byArtist: { "@type": "MusicGroup", name: article.artistName },
          ...(released ? { datePublished: article.releaseDate } : {}),
          ...(article.releaseUrl ? { url: article.releaseUrl } : {}),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Spotlight",
            item: "https://trenodo.com/spotlight",
          },
          {
            "@type": "ListItem",
            position: 2,
            name: article.headline,
            item: `https://trenodo.com/spotlight/${article.slug}`,
          },
        ],
      },
    ],
  };

  return (
    <>
      {!isDraft && (
        <script
          type="application/ld+json"
          // Built from the same already-published article data rendered
          // below — never raw user input reaching this template directly —
          // so this is safe without further escaping.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      )}
      <SiteHeader />

      <main className="flex-1 pb-24">
        {mode === "admin-draft" && (
          <div className="bg-amber-500/15 py-3 text-center text-sm text-amber-800 dark:text-amber-200">
            Draft. Only you can see this.
          </div>
        )}
        {mode === "shared-preview" && (
          <div className="bg-amber-500/15 py-3 text-center text-sm text-amber-800 dark:text-amber-200">
            Preview link. Not public yet.
          </div>
        )}

        {/*
          Two layouts rather than one that bends. A phone is too narrow to put
          a cover beside a headline without shrinking both past the point of
          being worth showing, so it stacks: photograph, cover centred across
          the edge, then the words on paper. Desktop keeps everything on the
          photograph, where there is room for it.
        */}

        {/* Phone */}
        <header className="sm:hidden">
          <div className="relative aspect-4/3 w-full bg-surface-muted">
            {hero && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl(hero, "md")}
                alt=""
                style={{ objectPosition: heroPosition }}
                className="h-full w-full object-cover"
              />
            )}
            {/* Lighter than the desktop scrim: nothing is set over this one,
                so it only has to seat the cover rather than carry text. */}
            <div className="absolute inset-0 bg-linear-to-t from-black/45 to-transparent" />
          </div>

          {article.coverAssetId && (
            // `relative` matters: the photograph above is a positioned
            // element, so a static box pulled up by a negative margin paints
            // underneath it. Giving the cover a position of its own puts it
            // back on top.
            <div className="relative z-10 flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl(article.coverAssetId, "md")}
                alt={`${article.releaseTitle} cover`}
                className="-mt-24 h-44 w-44 rounded-3xl object-cover shadow-float ring-1 ring-white/15"
              />
            </div>
          )}

          <div className={`${containerNarrow} mt-7 text-center`}>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">
              {article.artistName} · {KIND_LABELS[article.releaseKind]}
              {released && ` · ${released}`}
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-balance">
              {article.headline}
            </h1>
            <span className="mt-5 inline-flex">
              <Hearts rating={article.rating} className="h-5 w-5" />
            </span>
          </div>
        </header>

        {/* Desktop */}
        <header className="relative hidden sm:block">
          <div className="relative aspect-[21/9] w-full bg-surface-muted">
            {hero && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl(hero, "lg")}
                alt=""
                style={{ objectPosition: heroPosition }}
                className="h-full w-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/35 to-transparent" />

            {/*
              Anchored to the bottom edge of the photograph rather than laid
              out after it, so how far the cover hangs below doesn't depend on
              how tall the headline happens to be. `items-end` puts both
              bottoms on that edge; the cover's translate then pushes exactly
              a fifth of itself past it, and the text block's own padding
              lifts the hearts clear of it.
            */}
            <div className="absolute inset-x-0 bottom-0">
              <div className={container}>
                <div className="flex items-end gap-7">
                  {article.coverAssetId && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrl(article.coverAssetId, "md")}
                      alt={`${article.releaseTitle} cover`}
                      className="h-64 w-64 shrink-0 translate-y-[20%] rounded-3xl object-cover shadow-float ring-1 ring-white/15"
                    />
                  )}

                  {/* Bottom padding matches the column gap above, so the
                      space under the hearts reads as the same measure as the
                      space between the cover and the text. */}
                  <div className="min-w-0 pb-7">
                    <p className="text-xs font-medium uppercase tracking-[0.14em] text-white/80">
                      {article.artistName} · {KIND_LABELS[article.releaseKind]}
                      {released && ` · ${released}`}
                    </p>
                    <h1 className="mt-3 max-w-3xl text-5xl font-semibold tracking-tight text-white text-balance">
                      {article.headline}
                    </h1>
                    <span className="mt-5 inline-flex">
                      <Hearts
                        rating={article.rating}
                        className="h-5 w-5"
                        tone="light"
                      />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        <article className={`${containerNarrow} mt-12 sm:mt-28`}>
          <p className="mb-6 text-sm text-muted">
            By{" "}
            <Link
              href={authorPath(SPOTLIGHT_AUTHOR)}
              rel="author"
              className={`font-medium text-foreground hover:text-brand-700 ${focusable} rounded`}
            >
              {SPOTLIGHT_AUTHOR.name}
            </Link>
          </p>
          {paragraphs.map((paragraph, index) => (
            <p
              key={index}
              className={`text-pretty leading-relaxed ${
                index === 0
                  ? "text-xl text-foreground sm:text-2xl"
                  : "mt-6 text-base text-muted sm:text-lg"
              }`}
            >
              {paragraph}
            </p>
          ))}

          {article.releaseUrl && (
            <div className="mt-12">
              <a
                href={article.releaseUrl}
                target="_blank"
                rel="noreferrer noopener"
                className={button}
              >
                {upcoming ? "Pre-save" : "Listen to"} {article.releaseTitle}
              </a>
            </div>
          )}

          {/*
            The reader's turn: react, then pass it on. One card, so the two
            read as the end of the piece rather than two more sections.
          */}
          <div className="mt-16 overflow-hidden rounded-4xl border border-line bg-surface shadow-soft">
            {mode === "published" && (
              <div className="bg-linear-to-br from-brand-100 via-brand-50/70 to-transparent px-6 py-8 sm:px-10 sm:py-10">
                <ReactionBox slug={article.slug} initial={reaction} />
              </div>
            )}
            <div
              className={`px-6 py-7 sm:px-10 sm:py-8 ${
                mode === "published" ? "border-t border-dashed border-line" : ""
              }`}
            >
              <ShareBox title={article.headline} />
            </div>
          </div>

          {showBadges && (
            <BadgeBox
              slug={article.slug}
              title={article.releaseTitle}
              artist={article.artistName}
              rating={article.rating}
              maxRating={MAX_RATING}
            />
          )}

          <DiscoverLinks pages={discover} />

          <MoreSpotlights articles={related} />

          <div className="mt-14">
            <Link
              href="/spotlight"
              className={`text-sm text-muted transition-colors hover:text-foreground ${focusable}`}
            >
              ← All Spotlight pieces
            </Link>
          </div>
        </article>
      </main>

      <SiteFooter />
    </>
  );
}
