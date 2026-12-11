import type { Metadata } from "next";
import Link from "next/link";
import { CoverWall } from "@/app/_components/marketing/cover-wall";
import { FaqSection } from "@/app/_components/marketing/faq-section";
import { SiteFooter, SiteHeader } from "@/app/_components/site-header";
import { TermLink } from "@/app/_components/term-link";
import { container, focusable } from "@/app/_components/ui";
import { listPublishedSpotlights } from "@/lib/dal/spotlight";
import { getSpotlightTransparency, type Breakdown } from "@/lib/dal/spotlight-stats";
import {
  Columns,
  HeartLabel,
  Legend,
  NEUTRAL,
  NEUTRAL_DARK,
  PairedBars,
  SERIES,
  StackBar,
  Waffle,
  pct,
  type Segment,
} from "./_components/charts";

const PAGE_DESCRIPTION =
  "Who we write about in Trenodo Spotlight, in numbers: how many submissions get a Spotlight, and the spread across gender, genre, language and label.";

export const metadata: Metadata = {
  title: "Spotlight in Numbers: Who We Write About | Trenodo",
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/spotlight/transparency" },
  openGraph: {
    title: "Spotlight in Numbers",
    description: PAGE_DESCRIPTION,
    url: "/spotlight/transparency",
    siteName: "Trenodo",
    type: "website",
  },
};

// Counted fresh on every visit, like the Spotlight index.
export const dynamic = "force-dynamic";

/** Colour per category: the taxonomy's own order, and neutral for "no answer". */
function segmentsOf(rows: Breakdown[], pick: "submitted" | "featured"): Segment[] {
  // Slots are counted over every category in the list, before filtering
  // by count, so a category keeps its colour across both bars.
  let slot = 0;
  return rows.map((row) => {
    let color: string;
    if (row.value === "none") color = NEUTRAL;
    else if (row.value === "undisclosed") color = NEUTRAL_DARK;
    // More categories than colours: the extras go neutral rather than
    // reusing a colour that already means something else.
    else color = SERIES[slot++] ?? NEUTRAL_DARK;
    return { key: row.value, label: row.label, count: row[pick], color };
  });
}

const FAQS = [
  {
    q: "What counts as a submission?",
    a: "Every release a musician adds to Press Kit lands on our Spotlight list. That's a submission. No email or pitch needed.",
  },
  {
    q: "Where does the gender, genre and language data come from?",
    a: "From the musicians themselves. They tag their own release when they make the press kit. We never guess. If a release isn't tagged, it shows up as Not tagged.",
  },
  {
    q: "Why are the ratings so high?",
    a: "We only write about music we like. A Spotlight is a recommendation, not a verdict, so the scale starts where most reviews end.",
  },
  {
    q: "Why are some releases still on the list?",
    a: "We listen to every release, and some take longer than others. A Spotlight goes live on the day the music comes out, never before.",
  },
] as const;

export default async function SpotlightTransparencyPage() {
  const [stats, articles] = await Promise.all([
    getSpotlightTransparency(),
    listPublishedSpotlights(),
  ]);
  const { totals, submittedOutcomes: out } = stats;

  const women = stats.gender.find((g) => g.value === "woman")?.featured ?? 0;
  const genderTagged = stats.gender
    .filter((g) => g.value !== "none")
    .reduce((sum, g) => sum + g.featured, 0);

  // Atmosphere, not data: the wall isn't tied to any chart. Oldest first,
  // so it doesn't repeat the front page's wall, which leads with the newest.
  const covers = articles
    .filter((article) => article.coverAssetId)
    .reverse()
    .slice(0, 20)
    .map((article) => ({ coverAssetId: article.coverAssetId! }));

  const genres = [...stats.genre]
    .filter((g) => g.value !== "none")
    .sort((a, b) => b.featured - a.featured || b.submitted - a.submitted);

  const waffle = [
    ...Array.from({ length: out.featured }, (_, i) => ({
      key: `f${i}`,
      color: "bg-brand-600",
      label: "Submitted · in the Spotlight",
    })),
    ...Array.from({ length: out.inProgress }, (_, i) => ({
      key: `p${i}`,
      color: "bg-brand-300",
      label: "Submitted · Spotlight on its way",
    })),
    ...Array.from({ length: out.waiting }, (_, i) => ({
      key: `w${i}`,
      color: "border-2 border-dashed border-line-strong bg-surface",
      label: "Submitted · still on our list",
    })),
    ...Array.from({ length: out.passed }, (_, i) => ({
      key: `s${i}`,
      color: NEUTRAL,
      label: "Submitted · not this time",
    })),
  ];

  return (
    <>
      <SiteHeader />

      <main className="flex-1">
        {/* ------------------------------------------------------ hero */}
        <section className="relative isolate overflow-hidden pt-16 sm:pt-24 lg:pb-24">
          <div className="brand-wash" />
          {/* Covers drift down the right of the hero, from just past the
              text to the screen edge, and fade into the page on their left. */}
          {covers.length > 0 && (
            <div className="absolute inset-y-0 right-0 left-[calc(50%+2rem)] hidden [mask-image:linear-gradient(to_right,transparent,black_7rem)] lg:block">
              <CoverWall covers={covers} />
            </div>
          )}
          <div className={container}>
            <div className="lg:max-w-[30rem]">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600">
                Spotlight in numbers
              </p>
              <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
                Who gets the Spotlight?
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted text-pretty">
                Every <TermLink href="/spotlight">Spotlight</TermLink> is a choice. Here is every
                choice we&rsquo;ve made, counted: who we write about, how much of what you send us
                gets written about, and where we still have blind spots.
              </p>

              <dl className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 lg:grid-cols-2">
                <Figure value={String(totals.featured)} label="Spotlights published" />
                <Figure value={String(totals.artists)} label="artists written about" />
                <Figure value={String(totals.submitted)} label="releases submitted" />
                <Figure
                  value={stats.coverageRate === null ? "–" : pct(out.featured, totals.submitted)}
                  label={`of submissions got a Spotlight (${out.featured} of ${totals.submitted})`}
                  accent
                />
              </dl>
            </div>
          </div>

          {/* Phones and tablets: the wall as a band under the numbers. */}
          {covers.length > 0 && (
            <div className="relative mt-14 h-72 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_4rem)] sm:h-96 lg:hidden">
              <CoverWall covers={covers} />
            </div>
          )}
        </section>

        {/* ------------------------------------------------- the funnel */}
        <Section
          eyebrow="Every release, one square"
          title="What happens to what you send us"
          muted
        >
          <Card>
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="font-semibold">Every release submitted</h3>
              <span className="text-sm tabular-nums text-muted">{totals.submitted}</span>
            </div>
            <div className="mt-5">
              <Waffle cells={waffle} />
            </div>
            <div className="mt-6">
              <Legend
                items={[
                  { key: "f", label: "In the Spotlight", color: "bg-brand-600", note: String(out.featured) },
                  ...(out.inProgress > 0
                    ? [{ key: "p", label: "On its way", color: "bg-brand-300", note: String(out.inProgress) }]
                    : []),
                  { key: "w", label: "Still on our list", color: "border-2 border-dashed border-line-strong", note: String(out.waiting) },
                  { key: "s", label: "Not this time", color: NEUTRAL, note: String(out.passed) },
                ]}
              />
            </div>
          </Card>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Statement
              big={stats.acceptRate === null ? "–" : pct(stats.acceptRate * 100, 100)}
              text={`of the submissions we've made up our minds about got a Spotlight.`}
            />
            <Statement
              big={String(out.waiting)}
              text={`${out.waiting === 1 ? "release is" : "releases are"} still on our list. We listen to every one.`}
            />
          </div>
        </Section>

        {/* ----------------------------------------------------- gender */}
        <Section eyebrow="Gender" title="Who fronts the music">
          <div className="grid gap-10 lg:grid-cols-[2fr_3fr] lg:items-center">
            <div>
              <p className="text-7xl font-semibold tracking-tight tabular-nums text-chart-1 sm:text-8xl">
                {genderTagged === 0 ? "–" : pct(women, genderTagged)}
              </p>
              <p className="mt-4 max-w-sm text-lg leading-relaxed text-muted text-pretty">
                of the Spotlights with a gender tag are about a release fronted by a woman.
              </p>
            </div>
            <Card>
              <Legend items={segmentsOf(stats.gender, "featured")} />
              <div className="mt-6 space-y-5">
                <LabelledBar label="Submitted" count={totals.submitted}>
                  <StackBar segments={segmentsOf(stats.gender, "submitted")} noun="submissions" tall />
                </LabelledBar>
                <LabelledBar label="In the Spotlight" count={totals.featured}>
                  <StackBar segments={segmentsOf(stats.gender, "featured")} noun="Spotlights" tall />
                </LabelledBar>
              </div>
            </Card>
          </div>
        </Section>

        {/* ----------------------------------------------------- genres */}
        <Section
          eyebrow="Genre"
          title="What it sounds like"
          intro="How the mix of what you send us compares with the mix of what we write about. A release can have up to three genres, so each set of bars adds up to more than 100%."
          muted
        >
          <Card>
            <Legend
              items={[
                { key: "f", label: "In the Spotlight", color: "bg-brand-600" },
                { key: "s", label: "Submitted", color: "bg-brand-300" },
              ]}
            />
            <div className="mt-8">
              <PairedBars
                rows={genres.map((g) => ({ ...g, key: g.value }))}
                submittedTotal={totals.submitted}
                featuredTotal={totals.featured}
              />
            </div>
          </Card>
        </Section>

        {/* -------------------------------------------- small multiples */}
        <Section eyebrow="The rest of the mix" title="Language, label and format">
          <div className="grid gap-4 md:grid-cols-3">
            <MixCard title="Language" rows={stats.language} />
            <MixCard title="Label" rows={stats.label} />
            <MixCard title="Format" rows={stats.kind} />
          </div>
        </Section>

        {/* ---------------------------------------------- rhythm, rating */}
        <Section eyebrow="Rhythm and ratings" title="How often, and how much we liked it" muted>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="font-semibold">Spotlights per month</h3>
              <p className="mt-1 text-sm text-muted">The last twelve months.</p>
              <div className="mt-8">
                <Columns
                  columns={stats.months.map((m) => ({
                    key: m.key,
                    label: <span className="[writing-mode:vertical-rl] sm:[writing-mode:initial]">{m.label}</span>,
                    count: m.count,
                    tip: `${m.label} · ${m.count} ${m.count === 1 ? "Spotlight" : "Spotlights"}`,
                  }))}
                />
              </div>
            </Card>
            <Card>
              <h3 className="font-semibold">Ratings</h3>
              <p className="mt-1 text-sm text-muted">Hearts, out of six.</p>
              <div className="mt-8">
                <Columns
                  color="bg-brand-400"
                  columns={stats.ratings.map((r) => ({
                    key: String(r.hearts),
                    label: <HeartLabel hearts={r.hearts} />,
                    count: r.count,
                    tip: `${r.hearts} of 6 hearts · ${r.count} ${r.count === 1 ? "Spotlight" : "Spotlights"}`,
                  }))}
                />
              </div>
            </Card>
          </div>
        </Section>

        {/* ------------------------------------------------- the roster */}
        {articles.length > 0 && (
          <Section eyebrow="The roster" title="Every Spotlight, so far">
            <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6 sm:gap-3 lg:grid-cols-8">
              {articles.map((article) => (
                <li key={article.id}>
                  <Link
                    href={`/spotlight/${article.slug}`}
                    title={`${article.artistName} – ${article.releaseTitle}`}
                    className={`group relative block aspect-square overflow-hidden rounded-xl bg-surface-muted shadow-soft ${focusable}`}
                  >
                    <span className="absolute inset-0 grid place-items-center p-2 text-center text-[10px] font-medium leading-tight text-faint">
                      {article.artistName}
                    </span>
                    {article.coverAssetId && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/spotlight/image/${article.coverAssetId}?size=sm`}
                        alt={`${article.artistName} – ${article.releaseTitle}`}
                        loading="lazy"
                        className="relative h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        )}

        <FaqSection items={FAQS} />

        <section className={`${container} py-20 text-center`}>
          <p className="text-lg text-muted">
            Want to be in these numbers?{" "}
            <Link
              href="/spotlight/get-featured"
              className={`font-medium text-brand-600 hover:underline ${focusable} rounded`}
            >
              See how to get featured →
            </Link>
          </p>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}

/* ------------------------------------------------------------------ */

function Section({
  eyebrow,
  title,
  intro,
  muted = false,
  children,
}: {
  eyebrow: string;
  title: string;
  /** A sentence or two under the heading. */
  intro?: string;
  muted?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={muted ? "border-y border-line/70 bg-surface-muted/40 py-20 sm:py-28" : "py-20 sm:py-28"}>
      <div className={container}>
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-brand-600">{eyebrow}</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{title}</h2>
        {intro && (
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted text-pretty">{intro}</p>
        )}
        <div className="mt-10 sm:mt-12">{children}</div>
      </div>
    </section>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-4xl border border-line bg-surface p-6 shadow-soft sm:p-8">{children}</div>;
}

function Figure({ value, label, accent = false }: { value: string; label: string; accent?: boolean }) {
  return (
    <div
      className={`rounded-3xl border p-5 shadow-soft sm:p-6 ${
        accent ? "border-brand-600 bg-brand-600 text-white shadow-brand" : "border-line bg-surface"
      }`}
    >
      <dd className="text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">{value}</dd>
      <dt className={`mt-2 text-sm leading-snug text-pretty ${accent ? "text-white/85" : "text-muted"}`}>{label}</dt>
    </div>
  );
}

function Statement({ big, text }: { big: string; text: string }) {
  return (
    <div className="flex items-center gap-5 rounded-4xl border border-line bg-surface p-6 shadow-soft sm:p-8">
      <span className="text-5xl font-semibold tracking-tight tabular-nums text-brand-600">{big}</span>
      <span className="text-[15px] leading-relaxed text-muted text-pretty">{text}</span>
    </div>
  );
}

function LabelledBar({ label, count, children }: { label: string; count: number; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums text-faint">{count}</span>
      </div>
      {children}
    </div>
  );
}

function MixCard({ title, rows }: { title: string; rows: Breakdown[] }) {
  const segments = segmentsOf(rows, "featured");
  const total = segments.reduce((sum, s) => sum + s.count, 0);
  return (
    <Card>
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-muted">Of {total} Spotlights</p>
      <div className="mt-6">
        <StackBar segments={segments} noun="Spotlights" />
      </div>
      <ul className="mt-6 space-y-2.5 text-sm">
        {segments
          .filter((s) => s.count > 0)
          .map((s) => (
            <li key={s.key} className="flex items-center gap-2.5">
              <span aria-hidden className={`h-3 w-3 shrink-0 rounded-[4px] ${s.color}`} />
              <span className="flex-1 text-muted">{s.label}</span>
              <span className="font-medium tabular-nums">{s.count}</span>
              <span className="w-10 text-right tabular-nums text-faint">{pct(s.count, total)}</span>
            </li>
          ))}
      </ul>
    </Card>
  );
}
