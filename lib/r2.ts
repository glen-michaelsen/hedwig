import "server-only";
import { newId } from "./crypto";
import { getEnv } from "./db";

/** Keys are namespaced per tutor so a listing can never cross tenants. */
export function mediaKey(tutorId: string, filename: string) {
  const safe = filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
  return `${tutorId}/${newId()}-${safe}`;
}

export const MAX_PDF_BYTES = 20 * 1024 * 1024;

export async function putPdf(tutorId: string, file: File) {
  if (file.size > MAX_PDF_BYTES) {
    throw new Error("File is larger than 20 MB");
  }
  const env = await getEnv();
  const key = mediaKey(tutorId, file.name);
  await env.MEDIA.put(key, await file.arrayBuffer(), {
    httpMetadata: {
      contentType: file.type || "application/pdf",
    },
  });
  return { key, size: file.size };
}

/**
 * Press-kit objects. The account id leads the key so ownership can be
 * checked against the key itself, before anything is read or written.
 */
export function pressKey(
  accountId: string,
  releaseId: string,
  filename: string,
) {
  const safe = filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
  return `${accountId}/press/${releaseId}/${newId()}-${safe}`;
}

export function isOwnPressKey(
  key: string,
  accountId: string,
  releaseId: string,
) {
  return key.startsWith(`${accountId}/press/${releaseId}/`);
}

/**
 * Multipart, because a WAV master is tens of megabytes and neither a
 * Server Action (25 MB) nor a Worker's memory (128 MB) is somewhere to put
 * a whole one. The browser sends it in parts; only one part is ever held.
 */
export async function createUpload(key: string, contentType: string) {
  const env = await getEnv();
  return env.MEDIA.createMultipartUpload(key, {
    httpMetadata: { contentType },
  });
}

export async function resumeUpload(key: string, uploadId: string) {
  const env = await getEnv();
  return env.MEDIA.resumeMultipartUpload(key, uploadId);
}

export async function getObject(key: string) {
  const env = await getEnv();
  return env.MEDIA.get(key);
}

export async function deleteObject(key: string) {
  const env = await getEnv();
  await env.MEDIA.delete(key);
}

/**
 * Serves an object with byte-range support.
 *
 * Without this a browser must download a whole file before it can play any
 * of it, and the seek bar does nothing — a 60 MB WAV is unusable over a hotel
 * connection. With it, `<audio>` asks for the slice it needs, playback starts
 * on the first chunk, and dragging the scrubber fetches from the new offset
 * instead of starting again.
 *
 * `head()` first, because a suffix range ("give me the last 200 KB") can't be
 * turned into an offset without knowing the size.
 */
/**
 * How much one response may stream.
 *
 * This existed at 256 KB while the account was on the Workers Free plan,
 * where 10 ms of CPU per request meant ~400 KB was already fatal. On Paid
 * the ceiling is far higher, so a download hands over the whole file and
 * only an open-ended range is chunked — a player asking for "everything from
 * here" doesn't need 50 MB in one response to start playing.
 *
 * A range with an end ("bytes=0-51769725") is always served in full. Safari
 * asks for audio that way, and handed a short slice of what it asked for, it
 * plays that slice and then stops: about 29 seconds of a 24-bit WAV.
 */
const MAX_STREAM_BYTES = 8 * 1024 * 1024;

export async function objectResponse(
  key: string,
  request: Request,
  options: {
    contentType: string;
    filename?: string;
    download?: boolean;
    cacheControl?: string;
  },
): Promise<Response | null> {
  const env = await getEnv();
  const head = await env.MEDIA.head(key);
  if (!head) return null;

  const size = head.size;
  const disposition = options.filename
    ? `${options.download ? "attachment" : "inline"}; filename="${options.filename.replace(/["\\]/g, "")}"`
    : undefined;

  const baseHeaders: Record<string, string> = {
    "content-type": options.contentType,
    "accept-ranges": "bytes",
    "cache-control": options.cacheControl ?? "private, max-age=300",
    etag: head.httpEtag,
  };
  if (disposition) baseHeaders["content-disposition"] = disposition;

  const rangeHeader = request.headers.get("range");
  const match = rangeHeader?.match(/^bytes=(\d*)-(\d*)$/);

  // No range asked for: hand over the whole file. This is what a download
  // is, and a truncated one is worse than a slow one.
  if (!match) {
    const object = await env.MEDIA.get(key);
    if (!object) return null;
    return new Response(object.body, {
      headers: { ...baseHeaders, "content-length": String(size) },
    });
  }

  const [, rawStart, rawEnd] = match;
  let start: number;
  let end: number;
  let openEnded = false;

  if (rawStart === "") {
    // bytes=-N — the final N bytes.
    const suffix = Number(rawEnd);
    if (!Number.isFinite(suffix) || suffix <= 0) {
      return new Response("Range not satisfiable", {
        status: 416,
        headers: { "content-range": `bytes */${size}` },
      });
    }
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(rawStart);
    openEnded = rawEnd === "";
    end = openEnded ? size - 1 : Math.min(Number(rawEnd), size - 1);
  }

  if (!Number.isFinite(start) || start >= size || end < start) {
    return new Response("Range not satisfiable", {
      status: 416,
      headers: { "content-range": `bytes */${size}` },
    });
  }

  // An open-ended range gets at most one chunk. `preload="metadata"` sends
  // `Range: bytes=0-`, which read literally means "the whole 52 MB master";
  // Chrome and Firefox take the shorter answer and ask for the next range
  // when they need it. A range with an end gets exactly what it asked for
  // (see MAX_STREAM_BYTES), because Safari doesn't ask again.
  const end_capped = openEnded ? Math.min(end, start + MAX_STREAM_BYTES - 1) : end;
  const length = end_capped - start + 1;
  const object = await env.MEDIA.get(key, { range: { offset: start, length } });
  if (!object) return null;

  return new Response(object.body, {
    status: 206,
    headers: {
      ...baseHeaders,
      "content-length": String(length),
      "content-range": `bytes ${start}-${end_capped}/${size}`,
    },
  });
}

/**
 * A content-disposition header for any filename. Header values are ASCII,
 * so "Tæt på.wav" goes in twice: as "Tt p.wav" for old clients, and exact
 * in `filename*`, which every current browser reads instead.
 */
export function contentDisposition(type: "inline" | "attachment", filename: string) {
  const ascii = filename.replace(/[^\x20-\x7e]/g, "").replace(/["\\]/g, "").trim() || "download";
  const exact = encodeURIComponent(filename).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `${type}; filename="${ascii}"; filename*=UTF-8''${exact}`;
}
