import Link from "next/link";
import { notFound } from "next/navigation";
import { isAdmin, requireAccount } from "@/lib/auth";
import { pressOwnerFor } from "@/lib/press/scope";
import { daysAgoIso } from "@/lib/clock";
import { getEnv } from "@/lib/db";
import {
  getAccountSummary,
  getRelease,
  listAssets,
  type ReleaseAssetRow,
} from "@/lib/dal/press";
import { ASSET_RULES, formatBytes, type AssetKind } from "@/lib/press/assets";
import { parseTagList } from "@/lib/press/taxonomy";
import { Card, PageHeader, actionPill, buttonGhost } from "@/app/_components/ui";
import { TrackPlayer } from "@/app/_components/track-player";
import {
  getKitDaily,
  getKitStats,
  getKitTopAssets,
  listCoverage,
} from "@/lib/dal/kit-stats";
import { CoverageSection } from "./_components/coverage";
import { KitStatsPanel } from "./_components/kit-stats-panel";
import { PublishStatusMenu } from "./_components/publish-status-menu";
import { SpotlightChecklist } from "./_components/spotlight-checklist";
import { SpotlightMenu } from "./_components/spotlight-menu";
import { TransferOwnership } from "./_components/transfer-ownership";
import { getLiveSpotlightForRelease } from "@/lib/dal/spotlight";
import { MAX_RATING } from "@/lib/spotlight/slug";
import { displayName } from "@/lib/press/naming";
import { DeleteAssetButton } from "./_components/delete-asset-button";
import { RenameAssetButton } from "./_components/rename-asset-button";
import { CreditEditor, PhotoCard } from "./_components/photo-card";
import { Uploader } from "./_components/uploader";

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

const deletePill = `${actionPill} hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-700`;

function Section({
  id,
  title,
  releaseId,
  kind,
  children,
}: {
  id?: string;
  title: string;
  releaseId: string;
  kind: AssetKind;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mt-10 scroll-mt-6">
      <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
        {title}
      </h2>
      <Card className="mt-4">
        {children}
        <div className="mt-6 border-t border-line pt-6">
          <Uploader releaseId={releaseId} kind={kind} />
        </div>
      </Card>
    </section>
  );
}

function FileRow({
  asset,
  releaseId,
  children,
}: {
  asset: ReleaseAssetRow;
  releaseId: string;
  children?: React.ReactNode;
}) {
  return (
    <li className="flex flex-col gap-3 border-b border-line py-3 last:border-b-0 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="min-w-0 sm:flex-1">
        <p className="truncate text-sm font-medium">{displayName(asset)}</p>
        <p className="mt-0.5 truncate text-xs text-faint">
          {asset.title ? `${asset.filename} · ` : ""}
          {formatBytes(asset.sizeBytes)}
        </p>
        {children}
      </div>

      <div className="flex flex-wrap shrink-0 items-center gap-2">
        <RenameAssetButton
          releaseId={releaseId}
          assetId={asset.id}
          filename={asset.filename}
          title={asset.title}
          className={actionPill}
        />
        <a
          href={`/press/${releaseId}/asset/${asset.id}?download`}
          className={actionPill}
        >
          Download
        </a>
        <DeleteAssetButton
          releaseId={releaseId}
          assetId={asset.id}
          filename={displayName(asset)}
          className={deletePill}
        />
      </div>
    </li>
  );
}

export async function generateMetadata({ params }: PageProps<"/press/[id]">) {
  const { id } = await params;
  const account = await requireAccount(`/press/${id}`);
  const release = await getRelease(await pressOwnerFor(account, id), id);
  return { title: release ? `Press Kit: ${release.title}` : "Press Kit" };
}

/**
 * The day a Spotlight went live, as YYYY-MM-DD: its publish date, or the
 * release date if it was planned ahead and waited for that.
 */
function spotlightLiveOn(article: { publishedAt: Date | null; releaseDate: string | null }) {
  const published = article.publishedAt?.toISOString().slice(0, 10) ?? null;
  if (!published) return article.releaseDate;
  if (!article.releaseDate) return published;
  return article.releaseDate > published ? article.releaseDate : published;
}

export default async function ReleasePage({
  params,
}: PageProps<"/press/[id]">) {
  const { id } = await params;
  const account = await requireAccount(`/press/${id}`);
  // Your own kit, or, for an admin, whoever owns it (lib/press/scope.ts).
  const ownerId = await pressOwnerFor(account, id);
  const admin = await isAdmin(account);

  const since = await daysAgoIso(29);
  // The window itself, so the chart can draw the quiet days too. Pure date
  // arithmetic — no round trips hiding in here.
  const days = await Promise.all(
    Array.from({ length: 30 }, (_, index) => daysAgoIso(29 - index)),
  );

  /*
   * One batch rather than a chain. Every query is scoped by account, so
   * fetching them together is safe even before we know the release exists —
   * and it turns eight round trips to D1 into one wait instead of several,
   * which is what made publishing feel like nothing had happened.
   */
  const [
    release,
    assets,
    { APP_URL },
    totals,
    daily,
    downloads,
    plays,
    coverage,
    liveSpotlight,
  ] =
    await Promise.all([
      getRelease(ownerId, id),
      listAssets(ownerId, id),
      getEnv(),
      getKitStats(ownerId, id),
      getKitDaily(ownerId, id, since),
      getKitTopAssets(ownerId, id, "download"),
      getKitTopAssets(ownerId, id, "play"),
      listCoverage(ownerId, id),
      getLiveSpotlightForRelease(ownerId, id),
    ]);

  if (!release) notFound();

  // Admin only: who owns this kit, and the button to hand it over.
  const owner = admin ? await getAccountSummary(ownerId) : null;

  const byKind = (kind: AssetKind) =>
    assets.filter((asset) => asset.kind === kind);

  const cover = byKind("cover")[0];
  const photos = byKind("photo");
  const tracks = byKind("track");
  const documents = byKind("document");

  const date = formatDate(release.releaseDate);
  const shareUrl = release.slug ? `${APP_URL}/kit/${release.slug}` : null;

  return (
    <>
      {owner && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-brand-500/25 bg-brand-500/8 px-5 py-3">
          <p className="min-w-0 text-sm text-brand-700">
            <span className="font-semibold">Admin</span>
            {" · "}
            {owner.id === account.id ? (
              "This is your own press kit"
            ) : (
              <>
                Owned by {owner.name} ({owner.email})
              </>
            )}
          </p>
          <TransferOwnership
            releaseId={id}
            releaseTitle={release.title}
            currentOwnerId={ownerId}
          />
        </div>
      )}
      <PageHeader
        title={release.title}
        subtitle={
          <>
            {release.artistName} · {KIND_LABELS[release.kind]}
            {date && ` · ${date}`}
            {release.url && (
              <>
                {" · "}
                <a
                  href={release.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-brand-700 transition-colors hover:text-brand-600 dark:text-brand-300"
                >
                  Link
                </a>
              </>
            )}
            {release.filesUrl && (
              <>
                {" · "}
                <a
                  href={release.filesUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-brand-700 transition-colors hover:text-brand-600"
                >
                  Shared folder
                </a>
              </>
            )}
          </>
        }
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            {liveSpotlight && (
              <SpotlightMenu
                articleUrl={`${APP_URL}/spotlight/${liveSpotlight.slug}`}
              />
            )}
            <Link
              className={buttonGhost}
              href={`/press/${id}/edit`}
              aria-label="Edit release details"
            >
              Edit
            </Link>
            <PublishStatusMenu
              releaseId={id}
              published={release.published}
              shareUrl={shareUrl ?? ""}
            />
          </div>
        }
      />

      <SpotlightChecklist
        releaseId={id}
        hasCover={Boolean(cover)}
        photoCount={photos.length}
        url={release.url}
        genre={parseTagList(release.genre)}
        mood={parseTagList(release.mood)}
        country={release.country}
        language={release.language}
        labelStatus={release.labelStatus}
        gender={release.gender}
      />

      {release.notes && (
        <Card className="mt-6">
          <p className="text-sm leading-relaxed text-muted text-pretty whitespace-pre-line">
            {release.notes}
          </p>
        </Card>
      )}

      <section className="mt-10">
        <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
          Activity
        </h2>
        <div className="mt-4">
          <KitStatsPanel
            totals={totals}
            daily={daily}
            days={days}
            downloads={downloads}
            plays={plays}
            published={release.published}
            hasFolder={Boolean(release.filesUrl)}
          />
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
          Coverage
        </h2>
        <Card className="mt-4">
          <CoverageSection
            releaseId={id}
            items={coverage}
            spotlight={
              liveSpotlight
                ? {
                    url: `${APP_URL}/spotlight/${liveSpotlight.slug}`,
                    headline: liveSpotlight.headline,
                    rating: liveSpotlight.rating,
                    maxRating: MAX_RATING,
                    liveOn: spotlightLiveOn(liveSpotlight),
                  }
                : null
            }
          />
        </Card>
      </section>

      <Section id="cover" title={ASSET_RULES.cover.plural} releaseId={id} kind="cover">
        {cover ? (
          <div className="flex flex-wrap items-center gap-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/press/${id}/asset/${cover.id}?size=sm`}
              alt="Album cover"
              className="h-32 w-32 rounded-2xl object-cover"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{cover.filename}</p>
              <p className="mt-0.5 text-xs text-faint">
                {formatBytes(cover.sizeBytes)}
              </p>
              <div className="mt-2">
                <CreditEditor
                  releaseId={id}
                  assetId={cover.id}
                  filename={cover.filename}
                  caption={cover.caption}
                  emptyLabel="Add artwork credit"
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <a
                  href={`/press/${id}/asset/${cover.id}?download`}
                  className={actionPill}
                >
                  Download
                </a>
                <DeleteAssetButton
                  releaseId={id}
                  assetId={cover.id}
                  filename={cover.filename}
                  className={deletePill}
                />
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted">No cover yet.</p>
        )}
      </Section>

      <Section id="photos" title={ASSET_RULES.photo.plural} releaseId={id} kind="photo">
        {photos.length === 0 ? (
          <p className="text-sm text-muted">No press photos yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {photos.map((photo) => (
              <PhotoCard
                key={photo.id}
                releaseId={id}
                photo={{
                  id: photo.id,
                  filename: photo.filename,
                  caption: photo.caption,
                }}
                src={`/press/${id}/asset/${photo.id}?size=md`}
                href={`/press/${id}/asset/${photo.id}?size=lg`}
              />
            ))}
          </div>
        )}
      </Section>

      <Section title={ASSET_RULES.track.plural} releaseId={id} kind="track">
        {tracks.length === 0 ? (
          <p className="text-sm text-muted">No audio yet.</p>
        ) : (
          <ul>
            {tracks.map((track) => (
              <FileRow key={track.id} asset={track} releaseId={id}>
                <div className="mt-3 max-w-lg">
                  <TrackPlayer
                    src={`/press/${id}/asset/${track.id}`}
                    title={track.filename}
                  />
                </div>
              </FileRow>
            ))}
          </ul>
        )}
      </Section>

      <Section
        title={ASSET_RULES.document.plural}
        releaseId={id}
        kind="document"
      >
        {documents.length === 0 ? (
          <p className="text-sm text-muted">No documents yet.</p>
        ) : (
          <ul>
            {documents.map((document) => (
              <FileRow key={document.id} asset={document} releaseId={id} />
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
