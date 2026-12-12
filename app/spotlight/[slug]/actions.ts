"use server";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";
import { getPublishedSpotlight } from "@/lib/dal/spotlight";
import { REACTIONS, setReaction, type Reaction } from "@/lib/dal/spotlight-reactions";
import { ensureVoterKey } from "@/lib/visitor";

export type ReactionState = { reaction: Reaction | null; error?: string };

/**
 * A reader's answer to "What do you think about this?". The cookie is
 * issued here, on the first press, never on reading the page.
 */
export async function reactAction(slug: string, reaction: Reaction): Promise<ReactionState> {
  if (!REACTIONS.includes(reaction)) return { reaction: null };

  const article = await getPublishedSpotlight(slug);
  if (!article) return { reaction: null };

  const voterKey = await ensureVoterKey();
  const ip = (await headers()).get("cf-connecting-ip");
  const { cf } = await getCloudflareContext({ async: true });
  const country = typeof cf?.country === "string" ? cf.country : null;

  const result = await setReaction({
    spotlightId: article.id,
    voterKey,
    reaction,
    ip,
    country,
  });

  if (!result.ok) {
    return { reaction: null, error: "Lots of answers from here today. Try again tomorrow. 🙂" };
  }
  return { reaction };
}
