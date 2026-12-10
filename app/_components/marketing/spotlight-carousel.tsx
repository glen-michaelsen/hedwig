"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Hearts } from "../hearts";
import { container, focusable } from "../ui";

export type CarouselSpotlight = {
  id: string;
  slug: string;
  headline: string;
  rating: number;
  artistName: string;
  releaseTitle: string;
  photoAssetId: string | null;
  coverAssetId: string | null;
};

const AUTOPLAY_MS = 6000;

/** The page's text column edge: the 64rem container with its 2rem padding, never under 1.5rem. */
const EDGE = "max(1.5rem, calc((100vw - 64rem) / 2 + 2rem))";

/**
 * The latest Spotlights as big photo cards, swiped or stepped through.
 * Scroll snapping does the moving, so a swipe on a phone is native; the
 * arrows and dots only scroll the strip. It moves on by itself every few
 * seconds until someone takes over, and never with reduced motion.
 */
export function SpotlightCarousel({ items }: { items: CarouselSpotlight[] }) {
  const strip = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const [paused, setPaused] = useState(false);
  // Once someone has swiped, clicked or tabbed in, it stays theirs.
  const [handsOn, setHandsOn] = useState(false);

  const slides = () => Array.from(strip.current?.children ?? []) as HTMLElement[];

  // Measured from the first card, so any card lands where the first one sits.
  const goTo = useCallback((index: number) => {
    const el = strip.current;
    const cards = Array.from(el?.children ?? []) as HTMLElement[];
    if (!el || !cards[index]) return;
    el.scrollTo({ left: cards[index].offsetLeft - cards[0].offsetLeft, behavior: "smooth" });
  }, []);

  // Which card is in front, and whether the arrows have anywhere to go.
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    function update() {
      if (!el) return;
      const cards = Array.from(el.children) as HTMLElement[];
      let nearest = 0;
      let best = Infinity;
      cards.forEach((card, index) => {
        const distance = Math.abs(card.offsetLeft - cards[0].offsetLeft - el.scrollLeft);
        if (distance < best) {
          best = distance;
          nearest = index;
        }
      });
      setActive(nearest);
      setAtStart(el.scrollLeft < 8);
      setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 8);
    }
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    if (paused || handsOn || items.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => goTo(atEnd ? 0 : active + 1), AUTOPLAY_MS);
    return () => clearTimeout(timer);
  }, [active, atEnd, paused, handsOn, items.length, goTo]);

  const step = (direction: 1 | -1) => {
    setHandsOn(true);
    goTo(Math.min(slides().length - 1, Math.max(0, active + direction)));
  };

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setHandsOn(true)}
      onPointerDown={() => setHandsOn(true)}
    >
      {/* Full width, starting in line with the page's text column and
          running off the right edge. Room below for the cards' shadow,
          which the scroll box would otherwise cut. */}
      <ul
        ref={strip}
        aria-label="Latest Spotlights"
        style={{ paddingInline: EDGE, scrollPaddingInline: EDGE }}
        className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto pt-2 pb-14"
      >
        {items.map((item, index) => (
          <li
            key={item.id}
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${items.length}`}
            className="w-[82vw] max-w-[34rem] shrink-0 snap-start sm:w-[56vw]"
          >
            <Link
              href={`/spotlight/${item.slug}`}
              className={`group relative block aspect-4/5 overflow-hidden rounded-5xl bg-brand-900 shadow-float sm:aspect-5/4 ${focusable}`}
            >
              {item.photoAssetId && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/spotlight/image/${item.photoAssetId}?size=md`}
                  alt=""
                  loading={index < 2 ? "eager" : "lazy"}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
              )}
              <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                <div className="flex items-end gap-4">
                  {item.coverAssetId && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/spotlight/image/${item.coverAssetId}?size=sm`}
                      alt=""
                      loading="lazy"
                      className="h-16 w-16 shrink-0 rounded-2xl object-cover shadow-lift ring-1 ring-white/20 sm:h-20 sm:w-20"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                      {item.artistName}
                    </p>
                    <p className="truncate text-sm text-white/70">{item.releaseTitle}</p>
                  </div>
                </div>
                <p className="mt-4 text-lg font-medium leading-snug text-white text-balance sm:text-xl">
                  {item.headline}
                </p>
                <div className="mt-3">
                  <Hearts rating={item.rating} tone="light" className="h-5 w-5" />
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      {items.length > 1 && (
        <div className={`${container} -mt-6 flex items-center justify-between gap-4`}>
          <div className="flex flex-wrap gap-2">
            {items.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Show ${item.artistName}`}
                aria-current={index === active}
                onClick={() => {
                  setHandsOn(true);
                  goTo(index);
                }}
                className={`h-2.5 rounded-full transition-all ${focusable} ${
                  index === active ? "w-8 bg-brand-600" : "w-2.5 bg-brand-600/25 hover:bg-brand-600/45"
                }`}
              />
            ))}
          </div>
          <div className="flex gap-2">
            {([-1, 1] as const).map((direction) => (
              <button
                key={direction}
                type="button"
                aria-label={direction === -1 ? "Previous" : "Next"}
                disabled={direction === -1 ? atStart : atEnd}
                onClick={() => step(direction)}
                className={`grid h-11 w-11 place-items-center rounded-full border border-line bg-surface text-foreground shadow-soft transition-all hover:-translate-y-px hover:border-line-strong disabled:pointer-events-none disabled:opacity-35 ${focusable}`}
              >
                <span aria-hidden>{direction === -1 ? "←" : "→"}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
