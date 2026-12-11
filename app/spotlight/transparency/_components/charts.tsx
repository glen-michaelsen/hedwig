import type { ReactNode } from "react";
import { HeartShape } from "@/app/_components/hearts";
import { focusable } from "@/app/_components/ui";

/*
 * The charts on /spotlight/transparency. Plain HTML boxes rather than a
 * chart library: server-rendered, no client JS, and they read as part of
 * the page instead of an embedded widget. Hover (or keyboard focus) shows
 * the exact count; every chart also prints its numbers, so nothing hangs
 * on the tooltip or on colour alone.
 */

/** Fixed order — colour follows the entity, never its rank. */
export const SERIES = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"] as const;
/** For "Not tagged" and "Prefer not to say": present, but not a category of its own. */
export const NEUTRAL = "bg-line-strong";
export const NEUTRAL_DARK = "bg-faint/50";

export function pct(part: number, whole: number) {
  if (whole === 0) return "0%";
  return `${Math.round((part / whole) * 100)}%`;
}

/** A mark that names its exact value on hover and on keyboard focus. */
export function Tip({
  label,
  children,
  className = "",
  style,
}: {
  label: string;
  children?: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      tabIndex={0}
      aria-label={label}
      className={`group/tip relative ${focusable} ${className}`}
      style={style}
    >
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-foreground px-3 py-1.5 text-xs font-medium text-background opacity-0 shadow-lift transition-opacity group-hover/tip:opacity-100 group-focus-visible/tip:opacity-100"
      >
        {label}
      </span>
    </div>
  );
}

export type Segment = { key: string; label: string; count: number; color: string };

export function Legend({ items }: { items: { key: string; label: string; color: string; note?: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
      {items.map((item) => (
        <li key={item.key} className="inline-flex items-center gap-2">
          <span aria-hidden className={`h-3 w-3 rounded-[4px] ${item.color}`} />
          {item.label}
          {item.note && <span className="tabular-nums text-faint">{item.note}</span>}
        </li>
      ))}
    </ul>
  );
}

/**
 * A 100% bar. Segments sit 2px apart on the surface; a segment wide
 * enough to hold its percentage prints it.
 */
export function StackBar({
  segments,
  noun,
  tall = false,
}: {
  segments: Segment[];
  /** "Spotlights", "submissions" — for the tooltip. */
  noun: string;
  tall?: boolean;
}) {
  const total = segments.reduce((sum, s) => sum + s.count, 0);
  if (total === 0) {
    return <div className={`${tall ? "h-14" : "h-9"} rounded-xl border border-dashed border-line`} />;
  }
  return (
    <div className={`flex ${tall ? "h-14" : "h-9"} w-full gap-0.5`}>
      {segments
        .filter((s) => s.count > 0)
        .map((s) => {
          const share = s.count / total;
          return (
            <Tip
              key={s.key}
              label={`${s.label} · ${s.count} of ${total} ${noun} · ${pct(s.count, total)}`}
              className={`h-full min-w-1.5 rounded-[6px] ${s.color} transition-[filter] hover:brightness-95`}
              style={{ flexGrow: share, flexBasis: 0 }}
            >
              {share >= 0.14 && (
                <span
                  className={`absolute inset-0 grid place-items-center text-xs font-semibold tabular-nums ${
                    s.color === NEUTRAL || s.color === NEUTRAL_DARK
                      ? "text-foreground/70"
                      : "text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.25)]"
                  }`}
                >
                  {pct(s.count, total)}
                </span>
              )}
            </Tip>
          );
        })}
    </div>
  );
}

/**
 * Every release as one square, coloured by what happened to it. The point
 * of the waffle is that you can count them: with small numbers, a
 * percentage alone would overstate how much it means.
 */
export function Waffle({ cells }: { cells: { key: string; color: string; label: string }[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {cells.map((cell) => (
        <Tip
          key={cell.key}
          label={cell.label}
          className={`h-7 w-7 rounded-[7px] sm:h-8 sm:w-8 ${cell.color}`}
        />
      ))}
    </div>
  );
}

/**
 * Two bars per row: the share of submissions with this tag (light) and the
 * share of Spotlights with it (dark). Shares, not counts: the two groups
 * differ in size, and the question is whether the mix shifts between them.
 */
export function PairedBars({
  rows,
  submittedTotal,
  featuredTotal,
}: {
  rows: { key: string; label: string; submitted: number; featured: number }[];
  submittedTotal: number;
  featuredTotal: number;
}) {
  const share = (n: number, total: number) => (total === 0 ? 0 : n / total);
  const max = Math.max(
    0.01,
    ...rows.flatMap((r) => [share(r.submitted, submittedTotal), share(r.featured, featuredTotal)]),
  );
  return (
    <ul className="space-y-6">
      {rows.map((row) => (
        <li
          key={row.key}
          className="grid grid-cols-[7.5rem_1fr] items-center gap-4 sm:grid-cols-[12rem_1fr] sm:gap-6"
        >
          <span className="truncate text-sm font-medium sm:text-base">{row.label}</span>
          <div className="space-y-1.5">
            <Bar
              share={share(row.featured, featuredTotal)}
              max={max}
              color="bg-brand-600"
              label={`${row.label} · ${row.featured} of ${featuredTotal} Spotlights`}
            />
            <Bar
              share={share(row.submitted, submittedTotal)}
              max={max}
              color="bg-brand-300"
              label={`${row.label} · ${row.submitted} of ${submittedTotal} submissions`}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Bar({ share, max, color, label }: { share: number; max: number; color: string; label: string }) {
  return (
    <div className="flex h-6 items-center gap-2.5 sm:h-7">
      {share > 0 ? (
        <Tip
          label={label}
          className={`h-full rounded-r-[6px] rounded-l-[2px] ${color}`}
          style={{ width: `${(share / max) * 85}%`, minWidth: "0.375rem" }}
        />
      ) : (
        <span aria-hidden className="h-full w-px bg-line-strong" />
      )}
      <span className="text-sm font-semibold tabular-nums text-muted">{Math.round(share * 100)}%</span>
    </div>
  );
}

/** Upright columns with the count on top, for ratings and months. */
export function Columns({
  columns,
  color = "bg-brand-500",
  height = "h-48",
}: {
  columns: { key: string; label: ReactNode; count: number; tip: string }[];
  color?: string;
  height?: string;
}) {
  const max = Math.max(1, ...columns.map((c) => c.count));
  return (
    <div>
      <div className={`flex ${height} items-end gap-1.5 border-b border-line sm:gap-3`}>
        {columns.map((c) => (
          <div key={c.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
            {c.count > 0 && (
              <span className="text-xs font-semibold tabular-nums text-muted">{c.count}</span>
            )}
            <Tip
              label={c.tip}
              className={`w-full max-w-14 rounded-t-[6px] ${c.count > 0 ? color : "bg-transparent"}`}
              style={{ height: c.count > 0 ? `${(c.count / max) * 82}%` : "2px" }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5 sm:gap-3">
        {columns.map((c) => (
          <div key={c.key} className="flex flex-1 justify-center text-xs text-muted">
            {c.label}
          </div>
        ))}
      </div>
    </div>
  );
}

export function HeartLabel({ hearts }: { hearts: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 font-medium tabular-nums">
      {hearts}
      <HeartShape filled className="h-3 w-3 text-brand-500" />
    </span>
  );
}
