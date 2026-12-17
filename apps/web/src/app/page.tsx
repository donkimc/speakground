import { can } from "@fluentloop/core";
import { findGroup, findMembershipForUser } from "@fluentloop/db";
import { Button, KoreanHint } from "@fluentloop/ui";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppNav } from "@/components/app-nav";
import { EventSummaryCard } from "@/components/event-summary-card";
import { HomeCarousel } from "@/components/home-carousel";
import { Logo } from "@/components/logo";
import { PublicIntro } from "@/components/public-intro";
import { loadPinnedNotice } from "@/lib/board";
import { totalUnread } from "@/lib/chat";
import { COPY } from "@/lib/copy";
import { currentLocale } from "@/lib/current-locale";
import { getDb } from "@/lib/db";
import { loadNextEvent } from "@/lib/events";
import { loadMemberHomeSlides, loadPublicHomeSlides } from "@/lib/home-slides";
import { memberOrRedirect } from "@/lib/member";
import { albumAvailable, loadPhotos } from "@/lib/photos";
import { getSession } from "@/lib/session";
import { studyLink } from "@/lib/study";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; error_description?: string }>;
}) {
  let session: Awaited<ReturnType<typeof getSession>> = null;
  try {
    session = await getSession();
  } catch {
    session = null;
  }

  const params = await searchParams;
  if (!session?.user && params.error) {
    const next = new URLSearchParams();
    next.set("error", params.error);
    if (params.error_description) next.set("error_description", params.error_description);
    redirect(`/join?${next.toString()}`);
  }

  const consentedAt = session
    ? (session.user as { consentedAt?: Date | string | null }).consentedAt
    : null;
  const membership =
    session && consentedAt ? await findMembershipForUser(getDb(), session.user.id) : null;
  if (membership && membership.status !== "active") redirect("/pending");

  if (session && membership) {
    const member = await memberOrRedirect();
    const [group, nextEvent, unread, notice] = await Promise.all([
      findGroup(getDb(), membership.groupId),
      loadNextEvent(member),
      totalUnread(member),
      loadPinnedNotice(member),
    ]);
    const [nextStudy, recentPhotos, homeSlides] = await Promise.all([
      nextEvent ? studyLink(member, nextEvent.id) : null,
      albumAvailable() ? loadPhotos(member, null, 6) : [],
      loadMemberHomeSlides(membership.groupId),
    ]);
    const displayName =
      (session.user as { displayName?: string | null }).displayName?.trim() ||
      session.user.name?.trim();
    const copy = COPY[await currentLocale()];
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-8 px-4 pt-12 pb-28">
        <div className="space-y-2">
          <Logo />
          <h1 className="text-3xl font-bold tracking-tight">{membership.groupName}</h1>
          <p className="whitespace-pre-wrap text-muted-foreground">
            {group?.intro?.trim() || copy.introBody}
          </p>
          <p className="text-sm text-muted-foreground">
            Hi, <span className="font-medium text-foreground">{displayName}</span>.
          </p>
        </div>
        <section className="space-y-3" aria-labelledby="meet-heading">
          <h2 id="meet-heading" className="text-lg font-semibold">
            How we meet
          </h2>
          <KoreanHint>이렇게 만나요.</KoreanHint>
          <HomeCarousel slides={homeSlides} />
        </section>
        {notice ? (
          <Link
            href={`/board/${notice.id}`}
            className="block space-y-1 rounded-lg border border-border bg-accent px-4 py-3 text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <span className="block text-xs font-semibold tracking-wide uppercase">Notice</span>
            <span className="block font-semibold">{notice.title}</span>
            <span className="line-clamp-2 block text-sm">{notice.body}</span>
          </Link>
        ) : null}
        <section className="space-y-3" aria-labelledby="next-heading">
          <h2 id="next-heading" className="text-lg font-semibold">
            Next meetup
          </h2>
          {nextEvent ? (
            <>
              <EventSummaryCard event={nextEvent} />
              {nextStudy === "study" ? (
                <Button asChild className="w-full">
                  <Link href={`/events/${nextEvent.id}/study`}>Study for this meetup</Link>
                </Button>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No meetup scheduled yet.</p>
          )}
          {can(member.role, "active", "events.manage") ? (
            <Button asChild className="w-full">
              <Link href="/events/new">Create meetup</Link>
            </Button>
          ) : null}
          <KoreanHint>다음 모임</KoreanHint>
        </section>
        <Button asChild variant="secondary" className="w-full">
          <Link href="/chat">
            {unread > 0 ? `Chat · ${unread > 99 ? "99+" : unread} unread` : "Chat with the group"}
          </Link>
        </Button>
        <section className="space-y-3" aria-labelledby="photos-heading">
          <div className="flex items-center justify-between">
            <h2 id="photos-heading" className="text-lg font-semibold">
              Photos
            </h2>
            <Link href="/album" className="text-sm font-medium text-primary">
              Album
            </Link>
          </div>
          {recentPhotos.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No photos yet. Share one after a meetup!
            </p>
          ) : (
            <ul className="grid grid-cols-3 gap-1">
              {recentPhotos.map((photo) => (
                <li key={photo.id}>
                  <Link
                    href={`/album/${photo.id}`}
                    className="block aspect-square overflow-hidden rounded-sm bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {/* Served by our auth-checked route; next/image can't forward the session. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/photos/${photo.id}?size=thumb`}
                      alt={photo.caption || "Group photo"}
                      loading="lazy"
                      className="size-full object-cover"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="space-y-3" aria-labelledby="study-heading">
          <h2 id="study-heading" className="text-lg font-semibold">
            Study
          </h2>
          <Button asChild className="w-full">
            <Link href="/practice">Today&apos;s practice</Link>
          </Button>
          <Button asChild variant="secondary" className="w-full">
            <Link href="/notebook">Notebook</Link>
          </Button>
          <KoreanHint>매일 5~10분, 내 수준에 맞춘 영어 학습.</KoreanHint>
        </section>
        <AppNav />
      </main>
    );
  }

  const locale = await currentLocale();
  const copy = COPY[locale];
  const homeSlides = await loadPublicHomeSlides();
  return (
    <PublicIntro
      copy={copy}
      signedIn={Boolean(session)}
      slides={homeSlides}
      koreanHint={locale === "en" ? "이렇게 만나요." : undefined}
    />
  );
}
