import { can } from "@fluentloop/core";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActivityBar } from "@/components/activity-bar";
import { loadRoom } from "@/lib/chat";
import { memberOrRedirect } from "@/lib/member";

import { ChatRoom } from "./chat-room";

export const dynamic = "force-dynamic";

export default async function ChatRoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const member = await memberOrRedirect("chat.use");
  const { roomId } = await params;
  const room = await loadRoom(member, roomId);
  if (!room) notFound();

  return (
    <main className="mx-auto flex h-dvh w-full max-w-md flex-col px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="mb-3 space-y-1 border-b border-border pb-3">
        <ActivityBar fallbackHref="/chat" endHref="/chat" endLabel="End chat" />
        <h1 className="text-xl font-bold tracking-tight">{room.access.title}</h1>
        <p className="text-sm text-muted-foreground">
          {room.access.subtitle}
          {room.access.eventId ? (
            <>
              {" · "}
              <Link href={`/events/${room.access.eventId}`} className="text-primary">
                Event details
              </Link>
            </>
          ) : null}
        </p>
      </div>
      <ChatRoom
        roomId={room.access.id}
        initialMessages={room.messages}
        userId={member.userId}
        canModerate={can(member.role, "active", "chat.moderate")}
      />
    </main>
  );
}
