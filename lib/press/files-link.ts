/**
 * The service behind a shared-folder link, by hostname, so the kit can say
 * "Files on Dropbox" rather than a bare "More files". Anything unknown gets
 * null and the caller falls back to the generic wording.
 */
const HOSTS: { name: string; matches: (host: string) => boolean }[] = [
  { name: "Dropbox", matches: (h) => h === "dropbox.com" || h.endsWith(".dropbox.com") || h === "db.tt" },
  {
    name: "Google Drive",
    matches: (h) => h === "drive.google.com" || h === "docs.google.com",
  },
  { name: "WeTransfer", matches: (h) => h === "we.tl" || h === "wetransfer.com" || h.endsWith(".wetransfer.com") },
  {
    name: "OneDrive",
    matches: (h) => h === "1drv.ms" || h === "onedrive.live.com" || h.endsWith(".sharepoint.com"),
  },
  { name: "Box", matches: (h) => h === "box.com" || h.endsWith(".box.com") },
  { name: "iCloud", matches: (h) => h === "icloud.com" || h.endsWith(".icloud.com") },
  { name: "MEGA", matches: (h) => h === "mega.nz" || h === "mega.io" },
  { name: "Disco", matches: (h) => h === "disco.ac" || h.endsWith(".disco.ac") },
];

export function filesHost(url: string): string | null {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
  return HOSTS.find((entry) => entry.matches(host))?.name ?? null;
}

/** "Files on Dropbox", or "More files" when the service isn't one we know. */
export function filesLabel(url: string): string {
  const host = filesHost(url);
  return host ? `Files on ${host}` : "More files";
}
