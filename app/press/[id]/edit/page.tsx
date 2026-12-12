import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccount } from "@/lib/auth";
import { pressOwnerFor } from "@/lib/press/scope";
import { getRelease, listArtists } from "@/lib/dal/press";
import { Card, PageHeader, buttonQuiet } from "@/app/_components/ui";
import { parseTagList } from "@/lib/press/taxonomy";
import { updateReleaseAction } from "../../actions";
import { ReleaseForm } from "../../_components/release-form";
import { DeleteReleaseButton } from "./_components/delete-release-button";

export async function generateMetadata({
  params,
}: PageProps<"/press/[id]/edit">) {
  const { id } = await params;
  const account = await requireAccount(`/press/${id}/edit`);
  const release = await getRelease(await pressOwnerFor(account, id), id);
  return { title: release ? `Edit release: ${release.title}` : "Edit release" };
}

export default async function EditReleasePage({
  params,
  searchParams,
}: PageProps<"/press/[id]/edit">) {
  const { id } = await params;
  // Opened from the admin metadata table: cancel and save both go back there.
  const fromMetadata = (await searchParams).back === "metadata";
  const backHref = fromMetadata ? "/press/metadata" : `/press/${id}`;
  const account = await requireAccount(`/press/${id}/edit`);
  // An admin editing someone else's kit picks from the owner's artists.
  const ownerId = await pressOwnerFor(account, id);

  const [release, artists] = await Promise.all([
    getRelease(ownerId, id),
    listArtists(ownerId),
  ]);
  if (!release) notFound();

  return (
    <>
      <PageHeader
        title="Edit release"
        subtitle={release.title}
        action={
          <Link className={buttonQuiet} href={backHref}>
            Cancel
          </Link>
        }
      />

      <Card>
        <ReleaseForm
          action={updateReleaseAction}
          returnTo={fromMetadata ? "metadata" : undefined}
          artists={artists.map(({ id: artistId, name }) => ({
            id: artistId,
            name,
          }))}
          defaults={{
            id: release.id,
            artistId: release.artistId,
            title: release.title,
            kind: release.kind,
            url: release.url,
            filesUrl: release.filesUrl,
            releaseDate: release.releaseDate,
            notes: release.notes,
            genre: parseTagList(release.genre),
            mood: parseTagList(release.mood),
            country: release.country,
            city: release.city,
            language: release.language,
            labelStatus: release.labelStatus,
            gender: release.gender,
          }}
          submitLabel="Save changes"
        />
      </Card>

      <section className="mt-10">
        <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
          Danger zone
        </h2>
        <Card className="mt-4">
          <p className="text-sm leading-relaxed text-muted text-pretty">
            Deleting this release also deletes every file on it. Cover,
            photos, audio and documents. They are removed from storage too.
          </p>
          <div className="mt-5">
            <DeleteReleaseButton releaseId={release.id} title={release.title} />
          </div>
        </Card>
      </section>
    </>
  );
}
