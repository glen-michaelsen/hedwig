import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/app/_components/site-header";
import { headers } from "next/headers";
import { todayIso } from "@/lib/clock";
import { recordKitEvent } from "@/lib/dal/kit-stats";
import { isProbablyBot } from "@/lib/press/bots";
import { TrackedPlayer } from "./_components/tracked-player";
import { TrackedLink } from "./_components/tracking";
import { actionPill, container } from "@/app/_components/ui";
import { getPublicRelease, listPublicAssets } from "@/lib/dal/press";
import { formatBytes } from "@/lib/press/assets";
import { displayName } from "@/lib/press/naming";
import { filesHost, filesLabel } from "@/lib/press/files-link";
import { ImageViewer } from "./_components/image-viewer";
import { PhotoGallery } from "./_components/photo-gallery";

export const dynamic = "force-dynamic";

const KIND_LABELS = { single: "Single", ep: "EP", album: "Album" } as const;

function formatDate(value: string | null) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

export async function generateMetadata({
  params,
}: PageProps<"/kit/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const release = await getPublicRelease(slug);
  if (!release) return { title: "Not found | Trenodo" };

  return {
    title: `${release.title} by ${release.artistName} | Press kit`,
    description: `Press material for ${release.title} by ${release.artistName}.`,
  };
}

export default async function PublicPressKitPage({
  params,
}: PageProps<"/kit/[slug]">) {
  const { slug } = await params;

  const release = await getPublicRelease(slug);
  if (!release) notFound();

  // One counter per visit, crawlers excluded. Failing to count is never
  // worth failing to render.
  const userAgent = (await headers()).get("user-agent");
  if (!isProbablyBot(userAgent)) {
    try {
      await recordKitEvent({
        releaseId: release.id,
        kind: "view",
        day: await todayIso(),
      });
    } catch {
      // Counting is best-effort.
    }
  }

  const assets = await listPublicAssets(release.id);
  const cover = assets.find((asset) => asset.kind === "cover");
  const photos = assets.filter((asset) => asset.kind === "photo");
  const tracks = assets.filter((asset) => asset.kind === "track");
  const documents = assets.filter((asset) => asset.kind === "document");

  // No measuring here. Dimensions are recorded at upload; anything older is
  // measured when a visitor actually opens that one photo. Doing it during
  // render meant pulling every original through the Images binding at once,
  // which is what took the Worker over its CPU limit.
  const galleryPhotos = photos.map((photo) => ({
    id: photo.id,
    filename: photo.filename,
    caption: photo.caption,
    sizeBytes: photo.sizeBytes,
    width: photo.width,
    height: photo.height,
  }));

  const released = formatDate(release.releaseDate);
  const asset = (id: string) => `/kit/${slug}/asset/${id}`;

  return (
    <>
      <SiteHeader />

      <main className="flex-1 pb-24">
        <div className={`${container} pt-12 sm:pt-16`}>
          <div className="flex flex-col gap-7 sm:flex-row sm:items-end">
            {cover && (
              <ImageViewer
                image={{
                  id: cover.id,
                  filename: cover.filename,
                  caption: cover.caption,
                  sizeBytes: cover.sizeBytes,
                  width: cover.width,
                  height: cover.height,
                }}
                assetBase={`/kit/${slug}/asset`}
                label="the album cover"
                trackSlug={slug}
                className="shrink-0 rounded-3xl"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`${asset(cover.id)}?size=md`}
                  alt={`${release.title} cover`}
                  className="h-48 w-48 cursor-zoom-in rounded-3xl object-cover shadow-float transition-transform duration-500 hover:scale-[1.02] sm:h-60 sm:w-60"
                />
              </ImageViewer>
            )}

            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-300">
                Press kit
              </p>
              <h1 className="mt-3 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
                {release.title}
              </h1>
              <p className="mt-3 text-base text-muted">
                {release.artistName} · {KIND_LABELS[release.kind]}
                {released && ` · ${released}`}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                {release.url && (
                  <TrackedLink
                    slug={slug}
                    href={release.url}
                    className={actionPill}
                  >
                    Listen online
                  </TrackedLink>
                )}
                {cover && (
                  <a
                    href={`${asset(cover.id)}?download`}
                    className={actionPill}
                  >
                    Download cover
                  </a>
                )}
                {release.filesUrl && (
                  <TrackedLink
                    slug={slug}
                    href={release.filesUrl}
                    kind="folder"
                    className={actionPill}
                  >
                    {filesLabel(release.filesUrl)}
                  </TrackedLink>
                )}
              </div>
            </div>
          </div>

          {release.notes && (
            <p className="mt-10 max-w-2xl text-base leading-relaxed text-muted text-pretty whitespace-pre-line">
              {release.notes}
            </p>
          )}

          {tracks.length > 0 && (
            <section className="mt-14">
              <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                Music
              </h2>
              <ul className="mt-4 divide-y divide-line overflow-hidden rounded-4xl border border-line bg-surface">
                {tracks.map((track) => (
                  <li key={track.id} className="px-6 py-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {displayName(track)}
                        </p>
                        <p className="mt-0.5 text-xs text-faint">
                          {formatBytes(track.sizeBytes)}
                        </p>
                      </div>
                      <a
                        href={`${asset(track.id)}?download`}
                        className={actionPill}
                      >
                        Download
                      </a>
                    </div>

                    {/*
                      The player preloads metadata only, so a page with six
                      tracks fetches six headers rather than six masters. The
                      route answers Range requests, so playback starts on the
                      first chunk and seeking jumps straight to the offset.
                    */}
                    <div className="mt-3">
                      <TrackedPlayer
                        slug={slug}
                        assetId={track.id}
                        src={asset(track.id)}
                        title={displayName(track)}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {photos.length > 0 && (
            <section className="mt-14">
              <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                Press photos
              </h2>
              <div className="mt-4">
                <PhotoGallery
                  photos={galleryPhotos}
                  assetBase={`/kit/${slug}/asset`}
                  slug={slug}
                />
              </div>
            </section>
          )}

          {documents.length > 0 && (
            <section className="mt-14">
              <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                Documents
              </h2>
              <ul className="mt-4 divide-y divide-line overflow-hidden rounded-4xl border border-line bg-surface">
                {documents.map((document) => (
                  <li
                    key={document.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {displayName(document)}
                      </p>
                      <p className="mt-0.5 text-xs text-faint">
                        {formatBytes(document.sizeBytes)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <a href={asset(document.id)} target="_blank" rel="noreferrer" className={actionPill}>
                        Open
                      </a>
                      <a
                        href={`${asset(document.id)}?download`}
                        className={actionPill}
                      >
                        Download
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/*
            When everything lives in the shared folder, the folder is the
            material: a card that says so, rather than "on its way" above a
            pill that already leads to it.
          */}
          {assets.length === 0 && release.filesUrl && (
            <section className="mt-14 flex flex-col items-center gap-4 rounded-4xl border border-line bg-surface px-6 py-14 text-center">
              <p className="max-w-md text-sm text-muted text-pretty">
                The music, photos and other material for this release are in a
                shared folder
                {filesHost(release.filesUrl) ? ` on ${filesHost(release.filesUrl)}` : ""}.
              </p>
              <TrackedLink
                slug={slug}
                href={release.filesUrl}
                kind="folder"
                className={actionPill}
              >
                Open folder
              </TrackedLink>
            </section>
          )}

          {assets.length === 0 && !release.filesUrl && (
            <p className="mt-14 rounded-4xl border border-dashed border-line px-6 py-16 text-center text-sm text-muted">
              Material for this release is on its way.
            </p>
          )}
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
