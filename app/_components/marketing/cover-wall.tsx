export type WallCover = { coverAssetId: string };

const COLUMNS = 4;
/** Covers per column before it repeats: enough to run past the hero's height. */
const PER_COLUMN = 5;

/** Slow, and each column its own pace and starting height, so the wall never lines up. */
const SPEEDS = ["90s", "110s", "100s", "120s"];
const STAGGER = ["0rem", "-7rem", "-3rem", "-10rem"];

/**
 * Covers from published Spotlights as a tilted wall, alternately drifting
 * up and down. It fills whatever it's placed in, running off its edges:
 * the parent decides where the wall sits and clips it. The staggered
 * columns make its own edge, so nothing fades. Decorative, hidden from
 * screen readers; covers repeat when there are few. The motion is in
 * globals.css (.cover-column-up/-down) and stands still on request.
 */
export function CoverWall({ covers }: { covers: WallCover[] }) {
  if (covers.length === 0) return null;

  // Consecutive covers down each column, each column starting further
  // along the list, so even a handful of covers never stacks one cover on
  // itself or lines up across columns.
  const columns = Array.from({ length: COLUMNS }, (_, column) =>
    Array.from({ length: PER_COLUMN }, (_, row) => covers[(column * 3 + row) % covers.length]),
  );

  return (
    <div aria-hidden className="absolute inset-0">
      {/* Turned on its top-left corner: the columns lean right going down,
          so the wall never slides left into the text beside it. */}
      <div className="absolute -top-1/4 -left-6 flex origin-top-left -rotate-12 gap-5 sm:gap-6 lg:left-0">
        {columns.map((column, index) => (
          <div
            key={index}
            // The bottom padding matches the gap, so half the column is
            // exactly one set of covers and the loop has no jump.
            className={`flex w-36 shrink-0 flex-col gap-5 pb-5 sm:w-52 sm:gap-6 sm:pb-6 lg:w-60 ${
              index % 2 === 0 ? "cover-column-up" : "cover-column-down"
            }`}
            style={{ "--cover-speed": SPEEDS[index], marginTop: STAGGER[index] } as React.CSSProperties}
          >
            {/* Twice over, for a seamless loop. */}
            {[...column, ...column].map((cover, row) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={row}
                src={`/spotlight/image/${cover.coverAssetId}?size=md`}
                alt=""
                width={480}
                height={480}
                loading={row < PER_COLUMN ? "eager" : "lazy"}
                className="aspect-square w-full rounded-3xl object-cover shadow-2xl shadow-black/40 ring-1 ring-white/10"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
