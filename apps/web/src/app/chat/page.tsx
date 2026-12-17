import { formatChatTime } from "@fluentloop/core";
import { Badge, KoreanHint } from "@fluentloop/ui";
import Link from "next/link";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { listRooms } from "@/lib/chat";
import { memberOrRedirect } from "@/lib/member";

export const dynamic = "force-dynamic";

export default async function ChatListPage() {
  const member = await memberOrRedirect("chat.use");
  const rooms = await listRooms(member);
  const now = new Date();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref="/" endHref="/" endLabel="End" />
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Chat</h1>
        <p className="text-muted-foreground">
          The group chat, plus a chat for each meetup you&apos;re going to.
        </p>
        <KoreanHint>전체 채팅방과 참석하는 모임별 채팅방이에요.</KoreanHint>
      </div>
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
                      ? "Message deleted"
                      : `${room.last.author ?? "Deleted member"}: ${room.last.body}`}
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
