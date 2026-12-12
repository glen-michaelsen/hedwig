/**
 * Device, browser and OS from a user-agent string, coarse on purpose:
 * the analytics page groups by these, so "Chrome" beats "Chrome 131.0.6778".
 * Order matters below — Edge, Opera and Samsung all claim to be Chrome,
 * and every browser on iOS claims to be Safari.
 */
export type Device = "mobile" | "tablet" | "desktop";

export function parseUserAgent(ua: string): {
  device: Device;
  browser: string;
  os: string;
} {
  return { device: device(ua), browser: browser(ua), os: os(ua) };
}

function device(ua: string): Device {
  if (/iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(ua)) return "tablet";
  // iPadOS asks for the desktop site and says it's a Mac; only touch gives
  // it away, which a UA can't show. It counts as desktop — so does Plausible.
  if (/Mobi|iPhone|iPod|Android|IEMobile|Opera Mini/i.test(ua)) return "mobile";
  return "desktop";
}

function browser(ua: string): string {
  if (/Edg(e|A|iOS)?\//.test(ua)) return "Edge";
  if (/OPR\/|Opera/.test(ua)) return "Opera";
  if (/SamsungBrowser\//.test(ua)) return "Samsung Internet";
  if (/FBAN|FBAV|FB_IAB/.test(ua)) return "Facebook app";
  if (/Instagram/.test(ua)) return "Instagram app";
  if (/Firefox\/|FxiOS\//.test(ua)) return "Firefox";
  if (/CriOS\//.test(ua)) return "Chrome";
  if (/Chrome\//.test(ua)) return "Chrome";
  if (/Safari\//.test(ua)) return "Safari";
  return "Other";
}

function os(ua: string): string {
  if (/iPhone|iPad|iPod/.test(ua)) return "iOS";
  if (/Android/.test(ua)) return "Android";
  if (/CrOS/.test(ua)) return "ChromeOS";
  if (/Windows/.test(ua)) return "Windows";
  if (/Mac OS X|Macintosh/.test(ua)) return "macOS";
  if (/Linux/.test(ua)) return "Linux";
  return "Other";
}
