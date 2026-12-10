import Link from "next/link";
import type { Metadata } from "next";
import { CoverWall, type WallCover } from "./_components/marketing/cover-wall";
import { CoverWallChip, type WallFeature } from "./_components/marketing/cover-wall-chip";
import { SpotlightCarousel } from "./_components/marketing/spotlight-carousel";
import { SiteFooter, SiteHeader } from "./_components/site-header";
import {
  button,
  buttonGhost,
  buttonLarge,
  container,
  containerNarrow,
  focusable,
} from "./_components/ui";
import { listPublishedSpotlights } from "@/lib/dal/spotlight";
import { FaqSection } from "@/app/_components/marketing/faq-section";

const PAGE_DESCRIPTION =
  "Trenodo is a tool box for musicians. Student management, a free link in bio, a free setlist maker and an electronic press kit. All made for musicians, not borrowed from somewhere else.";

export const metadata: Metadata = {
  title: "Trenodo | The Musician Tool Box for Teaching, Promotion & Gigging",
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Trenodo | The Musician Tool Box",
    description: PAGE_DESCRIPTION,
    url: "/",
    siteName: "Trenodo",
    type: "website",
  },
};

/**
 * The one place both the visible FAQ and its schema.org markup are written,
 * so they can't drift apart — Google's FAQ rich result (and any AI answer
 * engine reading the JSON-LD) has to match what a visitor actually sees.
 */
const FAQS = [
  {
    q: "What is Trenodo?",
    a: "A tool box for musicians. Tutor for teaching. Link in Bio and Press Kit for promotion. Setlist for gigs. All in one account, instead of four apps that don't talk to each other.",
  },
  {
    q: "Is Trenodo a promotion tool for musicians?",
    a: "Partly. Link in Bio and Press Kit are made to help you promote a release. One page to send people to, and a press kit ready for a promoter or a blog. Tutor and Setlist take care of teaching and gigs.",
  },
  {
    q: "Which of Trenodo's tools are free?",
    a: "Link in Bio and Setlist are free. Forever. Nothing to pay to get started.",
  },
  {
    q: "Do my students need their own account?",
    a: "No. A student logs in to their own portal with just a phone number and a PIN you give them once. No app, and no password to forget.",
  },
] as const;

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      name: "Trenodo",
      url: "https://trenodo.com",
      description: PAGE_DESCRIPTION,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Any (web-based)",
      audience: { "@type": "Audience", audienceType: "Musicians" },
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQS.map((faq) => ({
        "@type": "Question",
        name: faq.q,
        acceptedAnswer: { "@type": "Answer", text: faq.a },
      })),
    },
  ],
};

// Reads the database (recent Spotlight pieces) and there's no cache in front
// of this Worker, so a prerendered copy would freeze on whatever was
// published at build time.
export const dynamic = "force-dynamic";

/* -------------------------------- sections ------------------------------- */

/**
 * Deep purple with light drifting through it (.aurora in globals.css), a
 * shine across the words that matter, and a wall of Spotlight covers
 * drifting beside it. All of it stands still for anyone who asks for
 * reduced motion.
 */
function Hero({ covers, features }: { covers: WallCover[]; features: WallFeature[] }) {
  return (
    <section className="relative isolate overflow-hidden bg-brand-900 pt-20 text-white sm:pt-28 lg:pb-28">
      <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-br from-brand-600 via-brand-800 to-brand-950" />
      <div aria-hidden className="aurora">
        <span />
        <span />
        <span />
      </div>
      {/* The wall fills the right of the hero, from just past the text to
          the screen edge, and bleeds off the top and bottom. */}
      <div className="absolute inset-y-0 right-0 left-[calc(50%+3rem)] hidden lg:block">
        <CoverWall covers={covers} />
        <CoverWallChip features={features} className="absolute bottom-14 left-24" />
      </div>

      <div className={container}>
        <div className="flex min-h-0 items-center lg:min-h-[38rem]">
          <div className="max-w-xl lg:max-w-[34rem]">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-medium text-white/85 backdrop-blur">
              <span aria-hidden>🎵</span>
              The Musician Tool Box
            </span>

            <h1 className="mt-7 text-5xl font-semibold leading-[1.05] tracking-tight text-balance sm:text-6xl lg:text-7xl">
              Making life{" "}
              <span className="text-shine">simpler and more efficient</span>{" "}
              for musicians.
            </h1>

            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/75 text-pretty">
              Music is a passion. For many of us, it is also a dream to make
              a living from it. Being a musician means handling a lot of
              things. We are a small helper, but we want to make your life a
              little easier.
            </p>

            <div className="mt-10 flex flex-wrap items-center gap-3.5">
              <Link
                href="/account/signup"
                className={`inline-flex items-center justify-center gap-2 rounded-full bg-white px-7 py-3.5 text-base font-semibold text-brand-800 shadow-xl shadow-black/25 transition-all hover:-translate-y-px hover:bg-brand-50 ${focusable}`}
              >
                Create your account
              </Link>
              <Link
                href="/login"
                className={`inline-flex items-center justify-center gap-2 rounded-full border border-white/30 bg-white/5 px-7 py-3.5 text-base font-medium text-white backdrop-blur transition-all hover:-translate-y-px hover:bg-white/12 ${focusable}`}
              >
                I&rsquo;m a student
              </Link>
            </div>

            <p className="mt-6 text-sm text-white/60">
              Free for musicians and students. Students never need an account.
            </p>
          </div>
        </div>
      </div>

      {/* Phones and tablets: the wall as a band under the text, edge to edge. */}
      <div className="relative mt-14 h-[22rem] overflow-hidden sm:h-[28rem] lg:hidden">
        <CoverWall covers={covers} />
        <CoverWallChip features={features} className="absolute bottom-6 left-6 sm:left-8" />
      </div>
    </section>
  );
}

/**
 * Who's behind it, near the end, once the page has shown what Trenodo
 * does. A big portrait over an offset purple panel, so it reads as a
 * person rather than a footnote.
 */
function AboutMe() {
  return (
    <section className="relative isolate overflow-hidden py-24 sm:py-32">
      <div className={container}>
        <div className="grid items-center gap-14 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
          <div className="relative mx-auto w-full max-w-sm lg:max-w-md">
            <div
              aria-hidden
              className="absolute inset-0 translate-x-4 translate-y-4 rotate-3 rounded-5xl bg-linear-to-br from-brand-500 to-brand-800 sm:translate-x-6 sm:translate-y-6"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/authors/glen-michaelsen.jpg"
              alt="Glen Michaelsen, the musician and teacher behind Trenodo"
              width={1000}
              height={1000}
              loading="lazy"
              className="relative aspect-square w-full rounded-5xl object-cover shadow-float"
            />
            <span className="absolute -bottom-5 left-6 inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-sm font-medium shadow-lift">
              <span aria-hidden>🎸</span>
              Musician and teacher
            </span>
          </div>

          <div className="text-center lg:text-left">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-brand-600">
              👋 About me
            </p>
            <h2 className="mt-3 text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
              Hi, I&rsquo;m <span className="text-brand-600">Glen</span>
            </h2>
            <p className="mx-auto mt-6 max-w-xl text-xl leading-relaxed text-muted text-pretty lg:mx-0">
              A hobby musician and music teacher from Denmark. I play guitar,
              write songs and sing. I started Trenodo to help musicians, and to
              bring a little more harmony to the music industry. 🎶
            </p>
            <Link href="/authors/glen-michaelsen" className={`mt-8 ${buttonGhost} ${buttonLarge}`}>
              More about me <span aria-hidden>→</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * All four tools are live now, so a per-card "Available now" pill would say
 * the same thing four times over — it stops meaning anything. Just the
 * tools themselves, each linking out to a subpage of its own. Four cards
 * read as a 2x2 grid rather than three-plus-a-lonely-fourth, which also
 * keeps each card from getting too narrow on a wide screen.
 */
function Tools() {
  const tools = [
    {
      emoji: "🎓",
      name: "Tutor",
      body: "Your students, your library and a note for every lesson. With a private part only you can read.",
      href: "/tutoring",
    },
    {
      emoji: "🔗",
      name: "Link in Bio",
      body: "One page for everything you want people to find: your music, your dates, your links. Made for musicians, not for everyone.",
      href: "/link-in-bio",
    },
    {
      emoji: "📸",
      name: "Press Kit",
      body: "Photos, tracks, lyrics and your story, on one page. Send it to a promoter without attaching nine files.",
      href: "/press-kit",
    },
    {
      emoji: "🎤",
      name: "Setlist",
      body: "Drag songs into sets, see each set grow towards its target length, and print a sheet for the stage.",
      href: "/setlist",
    },
  ];

  return (
    <section className="bg-linear-to-br from-brand-700 via-brand-800 to-brand-900 py-24 sm:py-32">
      <div className={container}>
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-brand-200">
            🧰 The tools
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white text-balance sm:text-4xl">
            Four tools. One account.
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-white/75 text-pretty">
            Use one, or use them all. They work together, so you don&rsquo;t
            have to juggle four different apps.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2">
          {tools.map((tool) => (
            <Link
              key={tool.name}
              href={tool.href}
              className={`group flex flex-col rounded-4xl bg-surface p-8 shadow-2xl shadow-black/35 transition-all hover:-translate-y-1 hover:shadow-black/50 ${focusable}`}
            >
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-500/12 text-xl"
                >
                  {tool.emoji}
                </span>
                <h3 className="text-lg font-semibold tracking-tight">
                  {tool.name}
                </h3>
              </div>
              <p className="mt-4 flex-1 text-[15px] leading-relaxed text-muted text-pretty">
                {tool.body}
              </p>
              <span className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-brand-600 px-5 py-2.5 text-sm font-medium text-white shadow-brand transition-colors group-hover:bg-brand-500">
                Explore {tool.name}
                <span
                  aria-hidden
                  className="transition-transform group-hover:translate-x-0.5"
                >
                  →
                </span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * The latest Spotlights, right under the hero: the reviews are the part of
 * Trenodo a visitor can enjoy before signing up for anything. A carousel,
 * so the photos, the artists and the ratings each get room.
 */
function Spotlight({
  articles,
}: {
  articles: Awaited<ReturnType<typeof listPublishedSpotlights>>;
}) {
  const recent = articles.slice(0, 8).map((article) => ({
    id: article.id,
    slug: article.slug,
    headline: article.headline,
    rating: article.rating,
    artistName: article.artistName,
    releaseTitle: article.releaseTitle,
    photoAssetId: article.headerAssetId ?? article.coverAssetId,
    coverAssetId: article.coverAssetId,
  }));

  return (
    <section className="py-24 sm:py-32">
      <div className={`${container} flex flex-wrap items-end justify-between gap-6`}>
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-brand-600">
            🔦 Spotlight
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            So much great music isn&rsquo;t getting enough listens.
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-muted text-pretty">
            I write a short piece about a release I think deserves more
            ears. No algorithm. Just one musician telling another
            musician&rsquo;s story. I can only cover a small part of what&rsquo;s
            out there. But I try to bring some of it to your playlist. 🎧
          </p>
        </div>
        <Link href="/spotlight" className={buttonGhost}>
          See Spotlight <span aria-hidden>→</span>
        </Link>
      </div>

      {recent.length === 0 ? (
        <p className={`${container} mt-10`}>
          <span className="block rounded-4xl border border-dashed border-line px-6 py-14 text-center text-sm text-muted">
            The first piece is being written.
          </span>
        </p>
      ) : (
        <div className="mt-10">
          <SpotlightCarousel items={recent} />
        </div>
      )}
    </section>
  );
}

function Faq() {
  return <FaqSection items={FAQS} />;
}

function ClosingCta() {
  return (
    <section className={`${containerNarrow} py-24 sm:py-32`}>
      <div className="brand-wash-clip relative isolate overflow-hidden rounded-5xl border border-line bg-surface px-8 py-16 text-center shadow-float sm:px-16">
        <div className="brand-wash" />
        <h2 className="text-4xl font-semibold tracking-tight text-balance">
          Create your free account today
        </h2>
        <p className="mx-auto mt-5 max-w-lg text-lg leading-relaxed text-muted text-pretty">
          Teach, release and play gigs from one place. Students and lesson
          notes, a press kit to send out, and a link in bio that actually
          leads somewhere. It takes about five minutes to get started.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3.5">
          <Link href="/account/signup" className={`${button} ${buttonLarge}`}>
            Create account
          </Link>
          <Link href="/account/login" className={`${buttonGhost} ${buttonLarge}`}>
            Log in
          </Link>
        </div>
      </div>
    </section>
  );
}

export default async function LandingPage() {
  const spotlights = await listPublishedSpotlights();
  const withCovers = spotlights.filter((article) => article.coverAssetId);
  const covers = withCovers.slice(0, 15).map((article) => ({ coverAssetId: article.coverAssetId! }));
  const features = withCovers.slice(0, 5).map((article) => ({
    slug: article.slug,
    artistName: article.artistName,
    releaseTitle: article.releaseTitle,
    rating: article.rating,
  }));

  return (
    <>
      <script
        type="application/ld+json"
        // Static, hand-written content only — never user input — so this is
        // safe without further escaping.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <SiteHeader />
      <main className="flex-1">
        <Hero covers={covers} features={features} />
        <Spotlight articles={spotlights} />
        <Tools />
        <Faq />
        <AboutMe />
        <ClosingCta />
      </main>
      <SiteFooter />
    </>
  );
}
