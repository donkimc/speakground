import { KoreanHint } from "@fluentloop/ui";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { memberOrRedirect } from "@/lib/member";
import { loadPhoto } from "@/lib/photos";

import { PhotoActions } from "./photo-actions";

export const dynamic = "force-dynamic";

export default async function PhotoPage({ params }: { params: Promise<{ id: string }> }) {
  const member = await memberOrRedirect();
  const { id } = await params;
  const photo = await loadPhoto(member, id);
  if (!photo) notFound();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar
        fallbackHref={photo.eventId ? `/album?event=${photo.eventId}` : "/album"}
        endHref={photo.eventId ? `/album?event=${photo.eventId}` : "/album"}
        endLabel="End"
      />
      {/* Served by our auth-checked route; next/image can't forward the session. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/api/photos/${photo.id}`}
        alt={photo.caption || (photo.eventTitle ? `Photo from ${photo.eventTitle}` : "Group photo")}
        width={photo.width}
        height={photo.height}
        className="h-auto w-full rounded-lg bg-muted"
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
      <AppNav />
    </main>
  );
}
