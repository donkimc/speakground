import { formatChatTime } from "@fluentloop/core";
import { Badge, KoreanHint } from "@fluentloop/ui";
import Link from "next/link";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { PendingChats } from "@/components/pending-chats";
import { listAiTalks } from "@/lib/ai-talk";
import { listPendingChats, listRooms } from "@/lib/chat";
import { COPY } from "@/lib/copy";
import { currentLocale } from "@/lib/current-locale";
import { memberOrRedirect } from "@/lib/member";

export const dynamic = "force-dynamic";

export default async function ChatListPage() {
  const member = await memberOrRedirect("chat.use");
  const locale = await currentLocale();
  const copy = COPY[locale];
  const [rooms, talks, pendingChats] = await Promise.all([
    listRooms(member),
    listAiTalks(member),
    listPendingChats(member),
  ]);
  const now = new Date();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref="/" endHref="/" endLabel={copy.end} />
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">{copy.chat}</h1>
        <p className="text-muted-foreground">
          {locale === "ko"
            ? "전체 채팅, 모임 채팅, 개인 채팅, 그리고 스터디 팩 이후의 AI 연습이에요."
            : "The group chat, meetup chats, private chats, and AI practice after a study pack."}
        </p>
        {locale === "en" ? (
          <KoreanHint>
            전체 채팅, 모임 채팅, 수락한 개인 채팅, 그리고 스터디 팩 이후의 AI 연습이에요.
          </KoreanHint>
        ) : null}
      </div>
      <p className="mb-6 text-sm text-muted-foreground">
        {locale === "ko" ? (
          <>
            개인 채팅은{" "}
            <Link href="/me/members" className="font-medium text-primary">
              멤버
            </Link>
            에서 시작해요.
          </>
        ) : (
          <>
            Start a private chat from{" "}
            <Link href="/me/members" className="font-medium text-primary">
              Members
            </Link>
            .
          </>
        )}
      </p>
      {pendingChats.length > 0 ? (
        <section className="mb-6 space-y-3" aria-labelledby="pending-chat-heading">
          <h2 id="pending-chat-heading" className="text-lg font-semibold">
            {locale === "ko" ? "수락을 기다리는 대화" : "Waiting to be accepted"}
          </h2>
          {locale === "en" ? <KoreanHint>아직 수락하지 않은 개인 채팅이에요.</KoreanHint> : null}
          <PendingChats requests={pendingChats} locale={locale} hostChat={member.role === "host"} />
        </section>
      ) : null}
      {talks.length > 0 ? (
        <section className="mb-6 space-y-3" aria-labelledby="ai-talk-heading">
          <h2 id="ai-talk-heading" className="text-lg font-semibold">
            {locale === "ko" ? "AI 연습" : "AI practice"}
          </h2>
          {locale === "en" ? (
            <KoreanHint>스터디 팩이 만들어진 모임의 AI 대화예요.</KoreanHint>
          ) : null}
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {talks.map((talk) => (
              <li key={talk.eventId}>
                <Link
                  href={`/events/${talk.eventId}/talk`}
                  className="block px-4 py-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
                >
                  <span className="block font-medium">{talk.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {talk.topic ? `${talk.topic} · ` : ""}
                    {talk.when}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {rooms.map((room) => (
          <li key={room.id}>
            <Link
              href={`/chat/${room.id}`}
              className="flex items-start justify-between gap-3 px-4 py-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
            >
              <span className="min-w-0 space-y-0.5">
                <span className="block font-medium">{room.title}</span>
                <span className="block text-xs text-muted-foreground">{room.subtitle}</span>
                {room.last ? (
                  <span className="block truncate text-sm text-muted-foreground">
                    {room.last.body === null
                      ? locale === "ko"
                        ? "삭제된 메시지"
                        : "Message deleted"
                      : `${room.last.author ?? (locale === "ko" ? "탈퇴한 멤버" : "Deleted member")}: ${room.last.body}`}
                  </span>
                ) : null}
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                {room.last ? (
                  <span className="text-xs text-muted-foreground">
                    {formatChatTime(new Date(room.last.createdAt), now)}
                  </span>
                ) : null}
                {room.unread > 0 ? (
                  <Badge variant="primary">
                    {room.unread > 99 ? "99+" : room.unread}
                    <span className="sr-only"> unread</span>
                  </Badge>
                ) : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <AppNav />
    </main>
  );
}
