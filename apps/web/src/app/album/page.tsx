import { KoreanHint } from "@fluentloop/ui";
import Link from "next/link";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { loadEventDetail, loadEventLists } from "@/lib/events";
import { memberOrRedirect } from "@/lib/member";
import { albumAvailable, loadPhotos } from "@/lib/photos";

import { PhotoUploader } from "./photo-uploader";

export const dynamic = "force-dynamic";

export default async function AlbumPage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string }>;
}) {
  const member = await memberOrRedirect();
  const { event: eventParam } = await searchParams;
  const event = eventParam ? await loadEventDetail(member, eventParam) : null;
  const available = albumAvailable();
  const [photos, lists] = await Promise.all([
    loadPhotos(member, event?.id ?? null),
    loadEventLists(member),
  ]);
  const eventOptions = [...lists.upcoming, ...lists.past]
    .filter((row) => row.myStatus === "going")
    .map((row) => ({
      id: row.id,
      label: `${row.title} · ${row.timeLabel}`,
    }));
  const canUploadHere = !event || event.myStatus === "going";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref="/" endHref="/" endLabel="End" />
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">
          {event ? `Photos: ${event.title}` : "Album"}
        </h1>
        <KoreanHint>모임 사진첩</KoreanHint>
        {event ? (
          <Link href="/album" className="text-sm font-medium text-primary">
            Show all photos
          </Link>
        ) : null}
      </div>

      {available && canUploadHere ? (
        <PhotoUploader
          events={event ? [] : eventOptions}
          defaultEventId={event?.id ?? ""}
          locked={Boolean(event)}
        />
      ) : available && event ? (
        <div className="mb-6 space-y-1">
          <p className="text-sm text-muted-foreground">Join this meetup to add photos.</p>
          <KoreanHint>이 모임에 참석해야 사진을 올릴 수 있어요.</KoreanHint>
        </div>
      ) : (
        <p className="mb-6 text-sm text-muted-foreground">
          The photo album is not set up yet. Ask the host.
        </p>
      )}

      {photos.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">No photos yet.</p>
      ) : (
        <ul className="mt-6 grid grid-cols-3 gap-1">
          {photos.map((photo) => (
            <li key={photo.id}>
              <Link
                href={
                  event
                    ? `/album/${photo.id}?event=${encodeURIComponent(event.id)}`
                    : `/album/${photo.id}`
                }
                className="block aspect-square overflow-hidden rounded-sm bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {/* Served by our auth-checked route; next/image can't forward the session. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/photos/${photo.id}?size=thumb`}
                  alt={
                    photo.caption ||
                    (photo.eventTitle ? `Photo from ${photo.eventTitle}` : "Group photo")
                  }
                  loading="lazy"
                  className="size-full object-cover"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <AppNav />
    </main>
  );
}
