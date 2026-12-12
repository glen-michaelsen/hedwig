import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getAccount, isAdmin } from "@/lib/auth";
import { isTrackedPath } from "@/lib/analytics/paths";
import { parseUserAgent } from "@/lib/analytics/user-agent";
import { recordEngagement, recordPageView } from "@/lib/dal/analytics";
import { getPublishedSpotlight } from "@/lib/dal/spotlight";
import { isProbablyBot } from "@/lib/press/bots";

/**
 * The page-view beacon from app/_components/page-tracker.tsx. Two kinds:
 * "view" when a page opens, "engage" with time on page and scroll depth
 * when the reader leaves it.
 *
 * Unauthenticated by necessity, and write-only: it answers 204 to
 * everything, so nothing can be read back or probed through it. A
 * malformed beacon is dropped, never an error — analytics must not
 * surface to a visitor.
 */

const ID = /^[0-9a-f-]{36}$/i;
const SPOTLIGHT_PATH = /^\/spotlight\/([a-z0-9-]+)$/;

function done() {
  return new Response(null, { status: 204 });
}

function clip(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

/** An outside referrer's host, or null for our own pages and direct visits. */
function referrerHost(value: unknown, ownHost: string): string | null {
  if (typeof value !== "string" || !value) return null;
  try {
    const host = new URL(value).hostname.replace(/^www\./, "");
    const own = ownHost.replace(/^www\./, "").split(":")[0];
    if (!host || host === own || host.endsWith(".trenodo.com") || host === "trenodo.com") {
      return null;
    }
    return host.slice(0, 120);
  } catch {
    return null;
  }
}

/** The admin's own browsing would otherwise be the biggest number on the page. */
async function isAdminVisit(request: Request) {
  if (!request.headers.get("cookie")?.includes("session_token")) return false;
  try {
    const account = await getAccount();
    return account ? await isAdmin(account) : false;
  } catch {
    return false;
  }
}

type Body = {
  type?: unknown;
  id?: unknown;
  path?: unknown;
  referrer?: unknown;
  search?: unknown;
  engagedMs?: unknown;
  scrollDepth?: unknown;
};

export async function POST(request: Request) {
  const userAgent = request.headers.get("user-agent");
  if (isProbablyBot(userAgent)) return done();

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return done();
  }

  if (typeof body.id !== "string" || !ID.test(body.id)) return done();

  try {
    if (body.type === "engage") {
      await recordEngagement({
        id: body.id,
        engagedMs: Number(body.engagedMs) || 0,
        scrollDepth: Number(body.scrollDepth) || 0,
      });
      return done();
    }

    if (body.type !== "view") return done();

    const path = clip(body.path, 300);
    if (!path || !path.startsWith("/") || !isTrackedPath(path)) return done();
    if (await isAdminVisit(request)) return done();

    const host = request.headers.get("host") ?? "";
    const search = new URLSearchParams(typeof body.search === "string" ? body.search : "");

    const slug = path.match(SPOTLIGHT_PATH)?.[1];
    const article = slug ? await getPublishedSpotlight(slug) : null;

    // Cloudflare fills these in; locally there's no cf object and no IP.
    const { cf } = await getCloudflareContext({ async: true });
    const country =
      clip(cf?.country, 2) ?? clip(request.headers.get("cf-ipcountry"), 2);

    await recordPageView({
      id: body.id,
      path,
      spotlightId: article?.id ?? null,
      referrer: referrerHost(body.referrer, host),
      utmSource: clip(search.get("utm_source") ?? search.get("ref"), 80),
      utmMedium: clip(search.get("utm_medium"), 80),
      utmCampaign: clip(search.get("utm_campaign"), 120),
      ip: request.headers.get("cf-connecting-ip") ?? "local",
      userAgent: userAgent ?? "",
      host,
      country: country && country !== "XX" ? country.toUpperCase() : null,
      region: clip(cf?.region, 80),
      city: clip(cf?.city, 80),
      ...parseUserAgent(userAgent ?? ""),
    });
  } catch (error) {
    console.warn("Page view not recorded:", error);
  }

  return done();
}
