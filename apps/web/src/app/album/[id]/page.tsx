import { KoreanHint } from "@fluentloop/ui";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { memberOrRedirect } from "@/lib/member";
import { loadPhotoComments } from "@/lib/photo-comments";
import { loadPhoto, loadPhotoNeighbors } from "@/lib/photos";

import { PhotoActions } from "./photo-actions";
import { PhotoComments } from "./photo-comments";
import { PhotoViewer } from "./photo-viewer";

export const dynamic = "force-dynamic";

function photoHref(id: string, eventId: string | null) {
  return eventId ? `/album/${id}?event=${encodeURIComponent(eventId)}` : `/album/${id}`;
}

export default async function PhotoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ event?: string }>;
}) {
  const member = await memberOrRedirect();
  const { id } = await params;
  const { event: eventParam } = await searchParams;
  const photo = await loadPhoto(member, id);
  if (!photo) notFound();
  const eventId = eventParam || photo.eventId;
  const [neighbors, comments] = await Promise.all([
    loadPhotoNeighbors(member, id, eventParam ? eventId : null),
    loadPhotoComments(member, id),
  ]);
  const albumHref = eventParam ? `/album?event=${encodeURIComponent(eventParam)}` : "/album";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref={albumHref} endHref={albumHref} endLabel="End" />
      <PhotoViewer
        photoId={photo.id}
        alt={photo.caption || (photo.eventTitle ? `Photo from ${photo.eventTitle}` : "Group photo")}
        width={photo.width}
        height={photo.height}
        previousHref={
          neighbors.previousId ? photoHref(neighbors.previousId, eventParam ?? null) : null
        }
        nextHref={neighbors.nextId ? photoHref(neighbors.nextId, eventParam ?? null) : null}
      />
      <div className="mt-4 space-y-1">
        {photo.caption ? <p>{photo.caption}</p> : null}
        <p className="text-sm text-muted-foreground">
          {photo.uploader} · {photo.time}
        </p>
        {photo.eventId && photo.eventTitle ? (
          <Link href={`/events/${photo.eventId}`} className="text-sm font-medium text-primary">
            {photo.eventTitle}
          </Link>
        ) : null}
        <KoreanHint>모임 멤버만 볼 수 있는 사진이에요.</KoreanHint>
      </div>
      <PhotoActions photoId={photo.id} canRemove={photo.canRemove} mine={photo.mine} />
      <PhotoComments photoId={photo.id} initial={comments} />
      <AppNav />
    </main>
  );
}
