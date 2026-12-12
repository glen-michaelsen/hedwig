"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { isTrackedPath } from "@/lib/analytics/paths";

/**
 * Counts page views for /account/analytics. No cookie, no storage: the
 * server tells visitors apart by a daily-salted hash (lib/dal/analytics.ts),
 * so there's nothing on the reader's device to consent to.
 *
 * One "view" beacon per page, including client-side navigations, then
 * "engage" beacons with time on page and scroll depth when the tab is
 * hidden, closed, or navigated away from.
 */

type Current = { path: string; id: string; at: number };
/** Survives React's dev-mode double effect, so that isn't two views. */
let current: Current | null = null;
/** document.referrer is only true for the first page of a load. */
let firstPage = true;

function send(data: Record<string, unknown>) {
  const body = JSON.stringify(data);
  try {
    if (navigator.sendBeacon?.("/api/pulse", new Blob([body], { type: "application/json" }))) {
      return;
    }
  } catch {
    // Fall through to fetch.
  }
  fetch("/api/pulse", {
    method: "POST",
    body,
    headers: { "content-type": "application/json" },
    keepalive: true,
  }).catch(() => {});
}

function scrollDepth() {
  const page = document.documentElement.scrollHeight;
  if (page <= 0) return 0;
  return Math.min(100, Math.round(((window.scrollY + window.innerHeight) / page) * 100));
}

export function PageTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || !isTrackedPath(pathname)) return;
    // An artist's preview link isn't a reader, and automation isn't either.
    if (new URLSearchParams(window.location.search).has("preview")) return;
    if (navigator.webdriver) return;
    // Every browser that matters has this over HTTPS; one that doesn't isn't counted.
    if (typeof crypto.randomUUID !== "function") return;

    const now = performance.now();
    let view: Current;
    if (current && current.path === pathname && now - current.at < 1000) {
      view = current;
    } else {
      view = { path: pathname, id: crypto.randomUUID(), at: now };
      send({
        type: "view",
        id: view.id,
        path: pathname,
        referrer: firstPage ? document.referrer : null,
        search: window.location.search,
      });
    }
    current = view;
    firstPage = false;

    let engagedMs = 0;
    let visibleSince: number | null = document.visibilityState === "visible" ? now : null;
    let depth = scrollDepth();

    function settle() {
      if (visibleSince !== null) {
        const t = performance.now();
        engagedMs += t - visibleSince;
        visibleSince = t;
      }
    }

    function report() {
      settle();
      send({ type: "engage", id: view.id, engagedMs, scrollDepth: depth });
    }

    function onScroll() {
      depth = Math.max(depth, scrollDepth());
    }

    function onVisibility() {
      if (document.visibilityState === "hidden") {
        report();
        visibleSince = null;
      } else {
        visibleSince = performance.now();
      }
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", report);

    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", report);
      // Leaving for another page in the app. Skipped for the dev-mode
      // remount, which happens within a few milliseconds.
      if (performance.now() - view.at > 1000) report();
    };
  }, [pathname]);

  return null;
}
