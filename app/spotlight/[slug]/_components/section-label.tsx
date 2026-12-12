import type { ReactNode } from "react";

/**
 * The header that starts each section under a Spotlight article: a small
 * brand-coloured label with a rule running out to the edge. It does the
 * dividing itself, so sections don't also need a border above them.
 */
export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-4">
      <p className="shrink-0 text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">
        {children}
      </p>
      <span aria-hidden="true" className="h-px flex-1 bg-linear-to-r from-line-strong to-transparent" />
    </div>
  );
}
