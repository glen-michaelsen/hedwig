import "server-only";
import { and, eq, gt, ne, sql } from "drizzle-orm";
import { spotlightReaction } from "@/db/schema";
import { hashIp } from "@/lib/crypto";
import { getDb } from "@/lib/db";

export type Reaction = (typeof spotlightReaction.$inferSelect)["reaction"];
export const REACTIONS: readonly Reaction[] = ["love", "great", "meh"];

/**
 * New answers from one address per article per day. A household or an
 * office shares an IP, so this is generous; it only stops someone clearing
 * cookies in a loop to stack one face.
 */
const NEW_PER_ADDRESS_PER_DAY = 5;

/** This browser's answer, if it has given one. */
export async function getReaction(spotlightId: string, voterKey: string) {
  const db = await getDb();
  const [row] = await db
    .select({ reaction: spotlightReaction.reaction })
    .from(spotlightReaction)
    .where(
      and(
        eq(spotlightReaction.spotlightId, spotlightId),
        eq(spotlightReaction.voterKey, voterKey),
      ),
    )
    .limit(1);
  return row?.reaction ?? null;
}

/**
 * Sets or changes this browser's answer. The primary key is the dedupe: a
 * browser has one row per article whatever happens up here, and pressing a
 * different face overwrites it.
 *
 * The caller has already checked the article is live.
 */
export async function setReaction(input: {
  spotlightId: string;
  voterKey: string;
  reaction: Reaction;
  ip: string | null;
  country: string | null;
}): Promise<{ ok: true } | { ok: false; reason: "rate-limited" }> {
  const db = await getDb();
  const ipHash = input.ip ? await hashIp(input.ip) : null;
  const existing = await getReaction(input.spotlightId, input.voterKey);

  if (!existing && ipHash) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recent = await db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(spotlightReaction)
      .where(
        and(
          eq(spotlightReaction.spotlightId, input.spotlightId),
          eq(spotlightReaction.ipHash, ipHash),
          gt(spotlightReaction.createdAt, since),
          ne(spotlightReaction.voterKey, input.voterKey),
        ),
      );
    if ((recent[0]?.n ?? 0) >= NEW_PER_ADDRESS_PER_DAY) {
      return { ok: false, reason: "rate-limited" };
    }
  }

  await db
    .insert(spotlightReaction)
    .values({
      spotlightId: input.spotlightId,
      voterKey: input.voterKey,
      reaction: input.reaction,
      ipHash,
      country: input.country,
    })
    .onConflictDoUpdate({
      target: [spotlightReaction.spotlightId, spotlightReaction.voterKey],
      set: { reaction: input.reaction, updatedAt: sql`(unixepoch())` },
    });

  return { ok: true };
}
