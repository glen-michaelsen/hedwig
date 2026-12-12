import Link from "next/link";
import { focusable } from "@/app/_components/ui";
import type { DiscoverStatus } from "@/lib/discover/pages";
import { SectionLabel } from "./section-label";

/** The live Discover pages this article is on: "More Danish female singers →". */
export function DiscoverLinks({ pages }: { pages: DiscoverStatus[] }) {
  if (pages.length === 0) return null;

  return (
    <nav aria-label="More like this" className="mt-20">
      <SectionLabel>More like this</SectionLabel>
      <ul className="mt-5 flex flex-wrap gap-2">
        {pages.map((status) => (
          <li key={status.page.slug}>
            <Link
              href={`/discover/${status.page.slug}`}
              className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-medium shadow-soft transition-all hover:-translate-y-0.5 hover:border-brand-400 hover:text-brand-700 ${focusable}`}
            >
              More {status.page.phrase} →
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
