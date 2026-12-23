import { can } from "@fluentloop/core";
import { findGroup, findMembershipForUser, listPosts } from "@fluentloop/db";
import { Button, KoreanHint } from "@fluentloop/ui";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppNav } from "@/components/app-nav";
import { EventSummaryCard } from "@/components/event-summary-card";
import { Logo } from "@/components/logo";
import { MeetupStudyStrip } from "@/components/meetup-study-strip";
import { PublicIntro } from "@/components/public-intro";
import { listRooms } from "@/lib/chat";
import { COPY } from "@/lib/copy";
import { currentLocale } from "@/lib/current-locale";
import { getDb } from "@/lib/db";
import { loadEventLists } from "@/lib/events";
import { loadPublicHomeSlides } from "@/lib/home-slides";
import { memberOrRedirect } from "@/lib/member";
import { albumAvailable, loadPhotos } from "@/lib/photos";
import { getSession } from "@/lib/session";
import { loadStudyHome } from "@/lib/study-review";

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
    const [group, lists, rooms, posts] = await Promise.all([
      findGroup(getDb(), membership.groupId),
      loadEventLists(member),
      listRooms(member),
      listPosts(getDb(), membership.groupId, null, 4),
    ]);
    const upcoming = lists.upcoming.filter((event) => !event.cancelled).slice(0, 3);
    const [study, recentPhotos] = await Promise.all([
      loadStudyHome(member, upcoming),
      albumAvailable() ? loadPhotos(member, null, 6) : [],
    ]);
    const newChats = rooms.filter((room) => room.unread > 0);
    const displayName =
      (session.user as { displayName?: string | null }).displayName?.trim() ||
      session.user.name?.trim();
    const locale = await currentLocale();
    const copy = COPY[locale];
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-8 px-4 pt-12 pb-28">
        <div className="space-y-2">
          <Logo />
          <h1 className="text-3xl font-bold tracking-tight">{membership.groupName}</h1>
          <p className="whitespace-pre-wrap text-muted-foreground">
            {group?.intro?.trim() || copy.introBody}
          </p>
          <p className="text-sm text-muted-foreground">
            {locale === "ko" ? "안녕하세요, " : "Hi, "}
            <span className="font-medium text-foreground">{displayName}</span>
            {locale === "ko" ? "님." : "."}
          </p>
        </div>
        <section className="space-y-3" aria-labelledby="upcoming-heading">
          <div className="flex items-center justify-between gap-3">
            <h2 id="upcoming-heading" className="text-lg font-semibold">
              {copy.upcomingEvents}
            </h2>
            <Link href="/events" className="text-sm font-medium text-primary">
              {copy.all}
            </Link>
          </div>
          {locale === "en" ? <KoreanHint>다가오는 모임</KoreanHint> : null}
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {locale === "ko" ? "아직 잡힌 모임이 없어요." : "No meetup scheduled yet."}
            </p>
          ) : (
            <ul className="space-y-3">
              {upcoming.map((event) => (
                <li key={event.id}>
                  <EventSummaryCard event={event} />
                </li>
              ))}
            </ul>
          )}
          {can(member.role, "active", "events.manage") ? (
            <Button asChild className="w-full">
              <Link href="/events/new">{copy.createMeetup}</Link>
            </Button>
          ) : null}
        </section>
        <section className="space-y-3" aria-labelledby="board-heading">
          <div className="flex items-center justify-between gap-3">
            <h2 id="board-heading" className="text-lg font-semibold">
              {copy.board}
            </h2>
            <Link href="/board" className="text-sm font-medium text-primary">
              {copy.all}
            </Link>
          </div>
          {locale === "en" ? <KoreanHint>게시판의 최근 글</KoreanHint> : null}
          {posts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {locale === "ko" ? "아직 글이 없어요." : "No posts yet."}
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {posts.map((post) => (
                <li key={post.id}>
                  <Link
                    href={`/board/${post.id}`}
                    className="block space-y-0.5 px-4 py-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
                  >
                    <span className="block text-xs font-semibold tracking-wide text-primary uppercase">
                      {post.category}
                    </span>
                    <span className="block font-medium">{post.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="space-y-3" aria-labelledby="chat-heading">
          <div className="flex items-center justify-between gap-3">
            <h2 id="chat-heading" className="text-lg font-semibold">
              {copy.newChat}
            </h2>
            <Link href="/chat" className="text-sm font-medium text-primary">
              {copy.all}
            </Link>
          </div>
          {locale === "en" ? <KoreanHint>아직 읽지 않은 대화</KoreanHint> : null}
          {newChats.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {locale === "ko" ? "새 메시지가 없어요." : "No new messages."}
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {newChats.map((room) => (
                <li key={room.id}>
                  <Link
                    href={`/chat/${room.id}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
                  >
                    <span className="min-w-0">
                      <span className="block font-medium">{room.title}</span>
                      <span className="block truncate text-sm text-muted-foreground">
                        {room.last?.body ?? room.subtitle}
                      </span>
                    </span>
                    <span className="text-sm font-semibold text-primary">
                      {room.unread > 99 ? "99+" : room.unread}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="space-y-3" aria-labelledby="study-heading">
          <div className="flex items-center justify-between gap-3">
            <h2 id="study-heading" className="text-lg font-semibold">
              {copy.meetupStudy}
            </h2>
            <Link href="/study" className="text-sm font-medium text-primary">
              {copy.study}
            </Link>
          </div>
          {locale === "en" ? <KoreanHint>다가오는 모임의 공부예요.</KoreanHint> : null}
          {!study.practicedToday ? (
            <Button asChild className="w-full">
              <Link href="/practice">{copy.todaysPractice}</Link>
            </Button>
          ) : null}
          {study.meetupStudies.length > 0 ? (
            <MeetupStudyStrip
              items={study.meetupStudies}
              openLabel={locale === "ko" ? "공부 열기" : "Open study"}
              doneLabel={locale === "ko" ? "퀴즈를 마쳤어요" : "Quiz finished"}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              {locale === "ko"
                ? study.practicedToday
                  ? "지금은 할 모임 공부가 없어요."
                  : "공개된 모임 공부가 아직 없어요."
                : study.practicedToday
                  ? "No meetup study is waiting."
                  : "No meetup study is ready yet."}
            </p>
          )}
        </section>
        <section className="space-y-3" aria-labelledby="photos-heading">
          <div className="flex items-center justify-between">
            <h2 id="photos-heading" className="text-lg font-semibold">
              {locale === "ko" ? "사진" : "Photos"}
            </h2>
            <Link href="/album" className="text-sm font-medium text-primary">
              {locale === "ko" ? "앨범" : "Album"}
            </Link>
          </div>
          {recentPhotos.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {locale === "ko"
                ? "아직 사진이 없어요. 모임 뒤에 올려 보세요."
                : "No photos yet. Share one after a meetup!"}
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
      locale={locale}
      signedIn={Boolean(session)}
      slides={homeSlides}
      koreanHint={locale === "en" ? "이렇게 만나요." : undefined}
    />
  );
}
