import Link from "next/link";
import { Hearts } from "../hearts";
import { focusable } from "../ui";

export type WallCover = { coverAssetId: string };

export type WallFeature = { slug: string; artistName: string; rating: number };

const COLUMNS = 3;
/** Enough covers in a column to fill the wall before it repeats. */
const PER_COLUMN = 5;

const SPEEDS = ["46s", "54s", "50s"];

/**
 * The hero's visual: covers from published Spotlights drifting in three
 * columns, alternately up and down, tilted a little. Decorative, so hidden
 * from screen readers; the chip links to the latest review. With only a
 * few reviews the covers repeat, so the wall is always full. The motion is
 * in globals.css (.cover-column-up/-down) and stands still on request.
 */
export function CoverWall({ covers, feature }: { covers: WallCover[]; feature: WallFeature | null }) {
  if (covers.length === 0) return null;

  const columns = Array.from({ length: COLUMNS }, (_, column) =>
    Array.from({ length: PER_COLUMN }, (_, row) => covers[(row * COLUMNS + column) % covers.length]),
  );

  return (
    <div className="relative w-full max-w-lg">
      <div
        aria-hidden
        className="cover-wall h-[26rem] overflow-hidden sm:h-[32rem] lg:h-[36rem]"
      >
        <div className="flex -rotate-6 scale-110 justify-center gap-4">
          {columns.map((column, index) => (
            <div
              key={index}
              // The bottom padding matches the gap, so half the column is
              // exactly one set of covers and the loop has no jump.
              className={`flex w-1/3 shrink-0 flex-col gap-4 pb-4 ${index % 2 === 0 ? "cover-column-up" : "cover-column-down"}`}
              style={{ "--cover-speed": SPEEDS[index] } as React.CSSProperties}
            >
              {/* Twice over, for a seamless loop. */}
              {[...column, ...column].map((cover, row) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={row}
                  src={`/spotlight/image/${cover.coverAssetId}?size=sm`}
                  alt=""
                  width={320}
                  height={320}
                  loading={row < PER_COLUMN ? "eager" : "lazy"}
                  className="aspect-square w-full rounded-3xl object-cover shadow-xl shadow-black/30 ring-1 ring-white/10"
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      {feature && (
        <Link
          href={`/spotlight/${feature.slug}`}
          className={`float-slow absolute bottom-10 left-0 inline-flex items-center gap-3 rounded-full bg-white px-5 py-3 text-sm font-medium text-foreground shadow-xl shadow-black/25 sm:-left-6 ${focusable}`}
        >
          <span className="max-w-[10rem] truncate">{feature.artistName}</span>
          <Hearts rating={feature.rating} className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  );
}
