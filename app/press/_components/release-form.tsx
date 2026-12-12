"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import type { ReleaseFormState } from "../actions";
import {
  ErrorText,
  FieldError,
  SectionTitle,
  button,
  input,
  label,
} from "@/app/_components/ui";
import { TagPicker } from "@/app/_components/tag-picker";
import {
  GENRES,
  GENRE_MAX,
  MOODS,
  MOOD_MAX,
  LANGUAGES,
  LABEL_STATUSES,
  GENDERS,
  NORDIC_COUNTRIES,
  OTHER_COUNTRIES,
} from "@/lib/press/taxonomy";
import {
  normalizeWebUrl,
  releaseFieldError,
  type ReleaseField,
  type ReleaseFieldErrors,
} from "@/lib/press/release-fields";

export type ArtistOption = { id: string; name: string };

export type ReleaseDefaults = {
  id?: string;
  artistId?: string;
  title?: string;
  kind?: "single" | "ep" | "album";
  url?: string | null;
  filesUrl?: string | null;
  releaseDate?: string | null;
  notes?: string | null;
  genre?: string[];
  mood?: string[];
  country?: string | null;
  city?: string | null;
  language?: string | null;
  labelStatus?: string | null;
  gender?: string | null;
};

const NEW_ARTIST = "__new__";

/** Top to bottom, so a failed save lands on the first field to fix. */
const FIELD_ORDER: ReleaseField[] = ["newArtist", "title", "releaseDate", "url", "filesUrl"];

type ArtistTags = {
  country: string | null;
  city: string | null;
  labelStatus: string | null;
  gender: string | null;
};

export function ReleaseForm({
  action,
  artists,
  artistDefaults,
  defaults,
  submitLabel,
  returnTo,
}: {
  action: (
    state: ReleaseFormState,
    formData: FormData,
  ) => Promise<ReleaseFormState>;
  artists: ArtistOption[];
  /** Latest country/city/label status/gender per artist, for prefilling a new release. */
  artistDefaults?: Record<string, ArtistTags | null>;
  defaults?: ReleaseDefaults;
  submitLabel: string;
  /** Where saving lands: "metadata" for the admin table, else the release. */
  returnTo?: "metadata";
}) {
  const [state, formAction, pending] = useActionState<
    ReleaseFormState,
    FormData
  >(action, {});

  /*
   * Fields are checked when you leave them, not while you're still typing
   * the first time. Once a field has been checked, it's rechecked on every
   * keystroke, so the red goes away the moment it's fixed.
   */
  const [errors, setErrors] = useState<ReleaseFieldErrors>({});
  const [touched, setTouched] = useState<ReadonlySet<ReleaseField>>(new Set());

  // The server checks again; whatever it finds replaces what's shown.
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    setErrors(state.fieldErrors ?? {});
  }

  function setFieldError(field: ReleaseField, problem: string | null) {
    setErrors((current) => {
      if ((current[field] ?? null) === problem) return current;
      const next = { ...current };
      if (problem) next[field] = problem;
      else delete next[field];
      return next;
    });
  }

  function field(name: ReleaseField, hintId?: string) {
    const problem = errors[name];
    const describedBy = [hintId, problem ? `${name}-error` : null].filter(Boolean).join(" ");
    const isLink = name === "url" || name === "filesUrl";
    return {
      "aria-invalid": problem ? true : undefined,
      "aria-describedby": describedBy || undefined,
      onChange: (event: { currentTarget: { value: string } }) => {
        if (touched.has(name) || problem) {
          setFieldError(name, releaseFieldError(name, event.currentTarget.value));
        }
      },
      onBlur: (event: { currentTarget: { value: string } }) => {
        const input = event.currentTarget;
        // "dropbox.com/…" becomes "https://www.dropbox.com/…" in the box,
        // so what you see is the link that will be saved.
        if (isLink && input.value.trim()) {
          const cleaned = normalizeWebUrl(input.value);
          if (cleaned.ok && cleaned.value !== input.value) input.value = cleaned.value;
        }
        setTouched((current) => (current.has(name) ? current : new Set(current).add(name)));
        setFieldError(name, releaseFieldError(name, input.value));
      },
    };
  }

  /*
   * Submitted by hand rather than through the form's action: React resets a
   * form after its action runs, which wiped every field whenever the server
   * said no. Calling the action ourselves keeps what was typed.
   */
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);

    const found: ReleaseFieldErrors = {};
    for (const name of FIELD_ORDER) {
      if (name === "newArtist" && artistChoice !== NEW_ARTIST) continue;
      const problem = releaseFieldError(name, String(data.get(name) ?? ""));
      if (problem) found[name] = problem;
    }

    if (Object.keys(found).length > 0) {
      setErrors(found);
      setTouched(new Set(FIELD_ORDER));
      const first = FIELD_ORDER.find((name) => found[name]);
      if (first) form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }

    startTransition(() => formAction(data));
  }

  // With no artists yet there is nothing to pick, so the form opens on the
  // "new artist" field rather than an empty dropdown.
  const [artistChoice, setArtistChoice] = useState(
    defaults?.artistId ?? (artists.length > 0 ? artists[0].id : NEW_ARTIST),
  );

  // Editing a specific release always shows what it actually has saved —
  // only a brand-new release inherits from the chosen artist's last one.
  const isEditing = Boolean(defaults?.id);
  const inherited = isEditing ? null : artistDefaults?.[artistChoice];
  const effectiveCountry = isEditing ? (defaults?.country ?? "") : (inherited?.country ?? "");
  const effectiveCity = isEditing ? (defaults?.city ?? "") : (inherited?.city ?? "");
  const effectiveLabelStatus = isEditing
    ? (defaults?.labelStatus ?? "")
    : (inherited?.labelStatus ?? "");
  const effectiveGender = isEditing ? (defaults?.gender ?? "") : (inherited?.gender ?? "");

  return (
    <form action={formAction} onSubmit={handleSubmit} noValidate className="space-y-5">
      {defaults?.id && (
        <input type="hidden" name="releaseId" value={defaults.id} />
      )}
      {returnTo && <input type="hidden" name="returnTo" value={returnTo} />}

      <div>
        <label className={label} htmlFor="artistId">
          Artist
        </label>
        <select
          className={input}
          id="artistId"
          name="artistId"
          value={artistChoice}
          onChange={(event) => setArtistChoice(event.target.value)}
        >
          {artists.map((artist) => (
            <option key={artist.id} value={artist.id}>
              {artist.name}
            </option>
          ))}
          <option value={NEW_ARTIST}>+ New artist…</option>
        </select>

        {artistChoice === NEW_ARTIST && (
          <>
            <input
              className={`${input} mt-3`}
              id="newArtist"
              name="newArtist"
              placeholder="Artist name"
              aria-label="New artist name"
              required
              {...field("newArtist")}
            />
            <FieldError id="newArtist-error">{errors.newArtist}</FieldError>
          </>
        )}
      </div>

      <div>
        <label className={label} htmlFor="title">
          Title
        </label>
        <input
          className={input}
          id="title"
          name="title"
          defaultValue={defaults?.title ?? ""}
          required
          {...field("title")}
        />
        <FieldError id="title-error">{errors.title}</FieldError>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="kind">
            Type
          </label>
          <select
            className={input}
            id="kind"
            name="kind"
            defaultValue={defaults?.kind ?? "single"}
          >
            <option value="single">Single</option>
            <option value="ep">EP</option>
            <option value="album">Album</option>
          </select>
        </div>

        <div>
          <label className={label} htmlFor="releaseDate">
            Release date
          </label>
          <input
            className={input}
            id="releaseDate"
            name="releaseDate"
            type="date"
            defaultValue={defaults?.releaseDate ?? ""}
            {...field("releaseDate")}
          />
          <FieldError id="releaseDate-error">{errors.releaseDate}</FieldError>
        </div>
      </div>

      <div>
        <label className={label} htmlFor="url">
          Link{" "}
          <span className="font-normal normal-case tracking-normal text-faint">
            (optional)
          </span>
        </label>
        <input
          className={input}
          id="url"
          name="url"
          type="url"
          placeholder="https://lnk.to/…"
          defaultValue={defaults?.url ?? ""}
          {...field("url")}
        />
        <FieldError id="url-error">{errors.url}</FieldError>
      </div>

      <div>
        <label className={label} htmlFor="filesUrl">
          Shared folder{" "}
          <span className="font-normal normal-case tracking-normal text-faint">
            (optional)
          </span>
        </label>
        <input
          className={input}
          id="filesUrl"
          name="filesUrl"
          type="url"
          placeholder="https://www.dropbox.com/…"
          defaultValue={defaults?.filesUrl ?? ""}
          {...field("filesUrl", "filesUrl-hint")}
        />
        <FieldError id="filesUrl-error">{errors.filesUrl}</FieldError>
        <p id="filesUrl-hint" className="mt-2 text-xs leading-relaxed text-faint">
          Keep material on Dropbox or Google Drive? Paste the folder link and
          it shows on your press kit next to the files you upload here. Make
          sure anyone with the link can open it.
        </p>
      </div>

      <div>
        <label className={label} htmlFor="notes">
          Notes{" "}
          <span className="font-normal normal-case tracking-normal text-faint">
            (optional)
          </span>
        </label>
        <textarea
          className={`${input} min-h-24 resize-y`}
          id="notes"
          name="notes"
          placeholder="Anything press should know"
          defaultValue={defaults?.notes ?? ""}
        />
      </div>

      <div className="border-y border-line py-6">
        <SectionTitle hint="Self-tagged, so releases can be found by genre, mood and market later.">
          Help people find this
        </SectionTitle>

        <div className="space-y-5">
          <TagPicker
            id="genre"
            name="genre"
            heading="Genre"
            options={[...GENRES]}
            max={GENRE_MAX}
            allowCustom={false}
            defaultSelected={defaults?.genre ?? []}
          />

          <TagPicker
            id="mood"
            name="mood"
            heading="Mood / vibe"
            options={[...MOODS]}
            max={MOOD_MAX}
            allowCustom={false}
            defaultSelected={defaults?.mood ?? []}
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="country">
                Country{" "}
                <span className="font-normal normal-case tracking-normal text-faint">
                  (optional)
                </span>
              </label>
              <select
                key={`country-${artistChoice}`}
                className={input}
                id="country"
                name="country"
                defaultValue={effectiveCountry}
              >
                <option value="">Not specified</option>
                <optgroup label="Nordic">
                  {NORDIC_COUNTRIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Other">
                  {OTHER_COUNTRIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div>
              <label className={label} htmlFor="city">
                City{" "}
                <span className="font-normal normal-case tracking-normal text-faint">
                  (optional)
                </span>
              </label>
              <input
                key={`city-${artistChoice}`}
                className={input}
                id="city"
                name="city"
                placeholder="Copenhagen"
                defaultValue={effectiveCity}
              />
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="language">
                Language{" "}
                <span className="font-normal normal-case tracking-normal text-faint">
                  (optional)
                </span>
              </label>
              <select
                className={input}
                id="language"
                name="language"
                defaultValue={defaults?.language ?? ""}
              >
                <option value="">Not specified</option>
                {LANGUAGES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={label} htmlFor="labelStatus">
                Label status{" "}
                <span className="font-normal normal-case tracking-normal text-faint">
                  (optional)
                </span>
              </label>
              <select
                key={`labelStatus-${artistChoice}`}
                className={input}
                id="labelStatus"
                name="labelStatus"
                defaultValue={effectiveLabelStatus}
              >
                <option value="">Not specified</option>
                {LABEL_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="gender">
                Gender{" "}
                <span className="font-normal normal-case tracking-normal text-faint">
                  (optional)
                </span>
              </label>
              <select
                key={`gender-${artistChoice}`}
                className={input}
                id="gender"
                name="gender"
                defaultValue={effectiveGender}
              >
                <option value="">Not specified</option>
                {GENDERS.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-xs leading-relaxed text-faint sm:pt-7">
              Who fronts this release. It helps lists like &ldquo;Danish female
              singers&rdquo; find you. Rather not say? That&rsquo;s an answer too.
            </p>
          </div>
        </div>
      </div>

      {state.error && <ErrorText>{state.error}</ErrorText>}

      <button className={button} disabled={pending}>
        {pending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
