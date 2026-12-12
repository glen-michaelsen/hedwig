"use client";

import { useState, useTransition } from "react";
import { focusable } from "@/app/_components/ui";
import type { Reaction } from "@/lib/dal/spotlight-reactions";
import { reactAction } from "../actions";

const OPTIONS: { value: Reaction; emoji: string; label: string }[] = [
  { value: "love", emoji: "😍", label: "Lovin' it!" },
  { value: "great", emoji: "😄", label: "Great" },
  { value: "meh", emoji: "😌", label: "Not for me" },
];

/**
 * "What do you think about this?" under a Spotlight article. One answer per
 * browser; pressing another face changes it. The choice shows at once and
 * rolls back if the server says no.
 */
export function ReactionBox({
  slug,
  initial,
}: {
  slug: string;
  initial: Reaction | null;
}) {
  const [chosen, setChosen] = useState<Reaction | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function choose(value: Reaction) {
    if (value === chosen || pending) return;
    const before = chosen;
    setChosen(value);
    setError(null);
    startTransition(async () => {
      try {
        const result = await reactAction(slug, value);
        if (result.error || !result.reaction) {
          setChosen(before);
          setError(result.error ?? "That didn't go through. Try again?");
        }
      } catch {
        setChosen(before);
        setError("That didn't go through. Try again?");
      }
    });
  }

  return (
    <section className="mt-16 border-t border-line pt-8" aria-labelledby="reaction-title">
      <h2
        id="reaction-title"
        className="text-xs font-semibold uppercase tracking-[0.1em] text-muted"
      >
        What do you think about this?
      </h2>

      <div className="mt-4 grid grid-cols-3 gap-2.5 sm:max-w-md">
        {OPTIONS.map((option) => {
          const selected = chosen === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => choose(option.value)}
              className={`group flex flex-col items-center gap-1.5 rounded-3xl border px-2 py-4 transition-all ${focusable} ${
                selected
                  ? "border-brand-500/40 bg-brand-500/10 shadow-soft"
                  : "border-line bg-surface hover:-translate-y-0.5 hover:border-line-strong hover:shadow-soft"
              } ${chosen && !selected ? "opacity-60 hover:opacity-100" : ""}`}
            >
              <span
                aria-hidden="true"
                className={`text-3xl leading-none transition-transform duration-200 sm:text-4xl ${
                  selected ? "scale-110" : "group-hover:scale-110"
                }`}
              >
                {option.emoji}
              </span>
              <span
                className={`text-xs font-medium sm:text-sm ${
                  selected ? "text-brand-700" : "text-muted"
                }`}
              >
                {option.label}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-3 min-h-5 text-sm text-muted" aria-live="polite">
        {error ?? (chosen ? "Thanks for telling us! 💜" : "")}
      </p>
    </section>
  );
}
