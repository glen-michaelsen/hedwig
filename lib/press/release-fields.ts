/**
 * The release form's per-field rules, shared by the browser (checking as
 * you type) and the server action (the check that counts). One copy, so the
 * two can't disagree about what a valid link is.
 */

export type ReleaseField = "newArtist" | "title" | "url" | "filesUrl" | "releaseDate";
export type ReleaseFieldErrors = Partial<Record<ReleaseField, string>>;

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/**
 * A web address, forgiving the usual slips: "dropbox.com/…" gets https://
 * in front, "https:/www…" is read the way the browser reads it. What's
 * stored is the cleaned-up address, so the link on the kit always works.
 */
export function normalizeWebUrl(
  raw: string,
): { ok: true; value: string } | { ok: false; error: string } {
  const text = raw.trim();
  const candidate = SCHEME.test(text) ? text : `https://${text}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: "That doesn't look like a link" };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, error: "Links start with https://" };
  }
  // "https://dropbox" parses, but no one can open it.
  if (!parsed.hostname.includes(".") || parsed.hostname.endsWith(".")) {
    return { ok: false, error: "The address is missing its ending, like .com" };
  }

  return { ok: true, value: parsed.href };
}

/** One field's problem, or null. Empty optional fields are fine. */
export function releaseFieldError(field: ReleaseField, raw: string): string | null {
  const value = raw.trim();

  switch (field) {
    case "newArtist":
      return value ? null : "Give the artist a name";
    case "title":
      return value ? null : "The release needs a title";
    case "url":
    case "filesUrl": {
      if (!value) return null;
      const result = normalizeWebUrl(value);
      return result.ok ? null : result.error;
    }
    case "releaseDate":
      return !value || /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? null
        : "That date doesn't look right";
  }
}
