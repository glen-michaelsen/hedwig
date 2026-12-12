/**
 * Which paths count as site traffic: the public site, not the tools.
 * Mirrors the private areas in app/robots.ts — a musician working in
 * their dashboard isn't a visitor, and their students' portal isn't ours
 * to measure. Each area is matched as itself or a folder, never as a bare
 * prefix, so /press doesn't swallow /press-kit or /s swallow /spotlight.
 */
const PRIVATE = ["/tutor", "/bio", "/press", "/setlists", "/s", "/api", "/oauth"];

/** /account is private except its two public front doors. */
const PUBLIC_ACCOUNT = new Set(["/account/login", "/account/signup"]);

export function isTrackedPath(path: string): boolean {
  if (path === "/account" || path.startsWith("/account/")) {
    return PUBLIC_ACCOUNT.has(path);
  }
  return !PRIVATE.some((area) => path === area || path.startsWith(`${area}/`));
}
