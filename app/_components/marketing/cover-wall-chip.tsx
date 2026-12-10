"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Hearts } from "../hearts";
import { focusable } from "../ui";

export type WallFeature = {
  slug: string;
  artistName: string;
  releaseTitle: string;
  rating: number;
};

const SHOW_MS = 5000;
const FADE_MS = 300;

/**
 * The newest Spotlights, one at a time, floating over the cover wall:
 * "Latest Spotlight", artist, release and hearts, linking to the review
 * on show. It fades to the next every few seconds, holds while hovered
 * or focused, and stays on the newest with reduced motion.
 */
export function CoverWallChip({ features, className = "" }: { features: WallFeature[]; className?: string }) {
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(true);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (held || features.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let swap: ReturnType<typeof setTimeout>;
    const fade = setTimeout(() => {
      setVisible(false);
      swap = setTimeout(() => {
        setIndex((current) => (current + 1) % features.length);
        setVisible(true);
      }, FADE_MS);
    }, SHOW_MS);
    return () => {
      clearTimeout(fade);
      clearTimeout(swap);
    };
  }, [index, held, features.length]);

  const feature = features[index];
  if (!feature) return null;

  return (
    <Link
      href={`/spotlight/${feature.slug}`}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className={`float-slow block w-72 rounded-3xl bg-white px-5 py-3.5 text-foreground shadow-xl shadow-black/25 ${focusable} ${className}`}
    >
      <span className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-brand-600">
        Latest Spotlight
      </span>
      <span
        className="mt-1 block transition-opacity ease-out"
        style={{ opacity: visible ? 1 : 0, transitionDuration: `${FADE_MS}ms` }}
      >
        <span className="block truncate text-[15px] font-semibold">{feature.artistName}</span>
        <span className="block truncate text-sm text-muted">{feature.releaseTitle}</span>
        <span className="mt-1.5 block">
          <Hearts rating={feature.rating} className="h-3.5 w-3.5" />
        </span>
      </span>
    </Link>
  );
}
