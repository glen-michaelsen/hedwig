"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getEnv } from "@/lib/db";
import * as dal from "@/lib/dal/spotlight";
import { sendNudge } from "@/lib/spotlight/nudge";
import { sendAutomaticSpotlightEmail, sendSpotlightEmailFor } from "@/lib/spotlight/notify";
import { MAX_QUOTE_LENGTH, MAX_QUOTES, quotesFromText } from "@/lib/spotlight/quotes";
import { isValidRating } from "@/lib/spotlight/slug";

export type SpotlightFormState = { error?: string };

/**
 * Spotlight has no tenant key — an article is about someone else's release by
 * design — so requireAdmin() at the top of every action is the entire
 * boundary. It is not optional in any of these.
 */
function readForm(
  formData: FormData,
):
  | { ok: true; value: Omit<dal.SpotlightInput, "releaseId"> }
  | { ok: false; error: string } {
  const headline = String(formData.get("headline") ?? "").trim();
  if (headline.length < 3) return { ok: false, error: "Give it a headline" };
  if (headline.length > 160) {
    return { ok: false, error: "That headline is too long for a URL. Keep it under 160 characters" };
  }

  const body = String(formData.get("body") ?? "").trim();
  if (body.length < 20) {
    return { ok: false, error: "The article is empty. Write a few lines" };
  }

  const rating = Number(formData.get("rating"));
  if (!isValidRating(rating)) {
    return { ok: false, error: "Pick a rating from 1 to 6 hearts" };
  }

  const headerAssetId = String(formData.get("headerAssetId") ?? "").trim();

  const quotes = quotesFromText(String(formData.get("quotes") ?? ""));
  if (quotes.length > MAX_QUOTES) {
    return { ok: false, error: `Pick up to ${MAX_QUOTES} quotes` };
  }
  const long = quotes.find((quote) => quote.length > MAX_QUOTE_LENGTH);
  if (long) {
    return {
      ok: false,
      error: `Keep each quote under ${MAX_QUOTE_LENGTH} characters, so it fits a story: "${long.slice(0, 40)}…"`,
    };
  }

  // Percentages from the drag handle. Anything outside 0-100 is a broken
  // client, not a user, so it clamps rather than errors.
  const focus = (name: string) => {
    const value = Number(formData.get(name));
    if (!Number.isFinite(value)) return 50;
    return Math.min(100, Math.max(0, Math.round(value)));
  };

  return {
    ok: true,
    value: {
      headline,
      body,
      rating,
      headerAssetId: headerAssetId.length > 0 ? headerAssetId : null,
      headerFocusX: focus("headerFocusX"),
      headerFocusY: focus("headerFocusY"),
      quotes,
    },
  };
}

export async function createSpotlightAction(
  _prev: SpotlightFormState,
  formData: FormData,
): Promise<SpotlightFormState> {
  await requireAdmin();

  const releaseId = String(formData.get("releaseId") ?? "").trim();
  if (!releaseId) return { error: "Choose a release to write about" };

  const parsed = readForm(formData);
  if (!parsed.ok) return { error: parsed.error };

  const id = await dal.createSpotlight({ releaseId, ...parsed.value });

  revalidatePath("/account/spotlight");
  revalidatePath("/spotlight");
  redirect(`/account/spotlight/${id}`);
}

export async function updateSpotlightAction(
  _prev: SpotlightFormState,
  formData: FormData,
): Promise<SpotlightFormState> {
  await requireAdmin();

  const id = String(formData.get("spotlightId") ?? "").trim();
  const existing = await dal.getSpotlight(id);
  if (!existing) return { error: "That article no longer exists" };

  const parsed = readForm(formData);
  if (!parsed.ok) return { error: parsed.error };

  await dal.updateSpotlight(id, {
    releaseId: existing.releaseId,
    ...parsed.value,
  });

  revalidatePath("/account/spotlight");
  revalidatePath(`/account/spotlight/${id}`);
  revalidatePath("/spotlight");
  revalidatePath(`/spotlight/${existing.slug}`);
  return {};
}

export async function togglePublishedAction(formData: FormData) {
  await requireAdmin();

  const id = String(formData.get("spotlightId"));
  const published = formData.get("published") === "1";
  await dal.setSpotlightPublished(id, published);

  // Tells the release's owner, once: "planned" ahead of a future release
  // date, "published" when it's live right away. Best-effort, so a mail
  // hiccup never blocks publishing.
  if (published) await sendAutomaticSpotlightEmail(id);

  revalidatePath("/account/spotlight");
  revalidatePath(`/account/spotlight/${id}`);
  revalidatePath("/spotlight");
}

/**
 * The test buttons on the admin page. Always to the admin's own inbox, never
 * to the musician, so testing and forwarding can't spam anyone. Doesn't
 * touch the automatic-email log either.
 */
export async function sendSpotlightTestEmailAction(
  spotlightId: string,
  kind: dal.SpotlightEmailKind,
): Promise<{ sentTo: string } | { error: string }> {
  const admin = await requireAdmin();
  if (kind !== "planned" && kind !== "published" && kind !== "reminder") return { error: "Unknown email" };

  const ok = await sendSpotlightEmailFor(spotlightId, kind, admin.email);
  return ok ? { sentTo: admin.email } : { error: "The email didn't go out. Try again in a moment" };
}

/** Called directly from a client onClick, not a <form> — same pattern as
 *  lookupLinkTitleAction in the Tutor material form. */
export async function getPreviewLinkAction(
  spotlightId: string,
): Promise<{ link: string } | { error: string }> {
  await requireAdmin();

  const article = await dal.getSpotlight(spotlightId);
  if (!article) return { error: "That article no longer exists" };

  const token = await dal.ensurePreviewToken(spotlightId);
  if (!token) return { error: "That article no longer exists" };

  const { APP_URL } = await getEnv();
  return { link: `${APP_URL}/spotlight/${article.slug}?preview=${token}` };
}

export async function deleteSpotlightAction(formData: FormData) {
  await requireAdmin();

  await dal.deleteSpotlight(String(formData.get("spotlightId")));

  revalidatePath("/account/spotlight");
  revalidatePath("/spotlight");
  redirect("/account/spotlight");
}

export async function skipReleaseAction(formData: FormData) {
  await requireAdmin();
  await dal.skipRelease(String(formData.get("releaseId")));
  revalidatePath("/account/spotlight/new");
  revalidatePath("/account/spotlight/board");
}

export async function unskipReleaseAction(formData: FormData) {
  await requireAdmin();
  await dal.unskipRelease(String(formData.get("releaseId")));
  revalidatePath("/account/spotlight/new");
  revalidatePath("/account/spotlight/board");
}

/** Mark a release as one to write about. Admin-only, and never shown to its owner. */
export async function planReleaseAction(formData: FormData) {
  await requireAdmin();
  await dal.planRelease(String(formData.get("releaseId")));
  revalidatePath("/account/spotlight/board");
}

export async function unplanReleaseAction(formData: FormData) {
  await requireAdmin();
  await dal.unplanRelease(String(formData.get("releaseId")));
  revalidatePath("/account/spotlight/board");
}

/**
 * The board's email asking an owner for what's missing. "me" sends the
 * same email to the admin, as a test, without logging it as sent.
 */
export async function sendNudgeAction(formData: FormData) {
  const admin = await requireAdmin();
  const releaseId = String(formData.get("releaseId"));
  const toMe = formData.get("to") === "me";
  const sent = await sendNudge(releaseId, toMe ? admin.email : undefined);
  revalidatePath("/account/spotlight/board");
  redirect(`/account/spotlight/board/email/${releaseId}?sent=${sent ? (toMe ? "me" : "owner") : "failed"}`);
}

/** The board's "For posting" boxes: shared as a feed post, or as a story. */
export async function toggleSocialAction(formData: FormData) {
  await requireAdmin();
  const kind = formData.get("kind");
  if (kind !== "post" && kind !== "story") return;
  await dal.setSocialDone(String(formData.get("spotlightId")), kind, formData.get("done") === "1");
  revalidatePath("/account/spotlight/board");
}
