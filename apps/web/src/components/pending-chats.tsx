import type { Locale } from "@fluentloop/core";

import type { PendingChatRequest } from "@/lib/chat";

import { MemberChatButton } from "./member-chat-button";

/** Incoming and outgoing private-chat requests that still need a reply. */
export function PendingChats({
  requests,
  locale,
  hostChat,
}: {
  requests: PendingChatRequest[];
  locale: Locale;
  hostChat: boolean;
}) {
  if (requests.length === 0) return null;
  const ko = locale === "ko";
  return (
    <ul className="space-y-2">
      {requests.map((request) => (
        <li
          key={request.userId}
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-4 py-3"
        >
          <span className="text-sm">
            {request.incoming
              ? ko
                ? `${request.name}님이 대화를 원해요`
                : `${request.name} wants to chat`
              : ko
                ? `${request.name}님의 수락을 기다려요`
                : `Waiting for ${request.name}`}
          </span>
          {request.incoming ? (
            <MemberChatButton
              userId={request.userId}
              chat="pending-in"
              roomId={null}
              host={hostChat}
              locale={locale}
            />
          ) : (
            <span className="text-sm text-muted-foreground">{ko ? "수락 대기" : "Waiting"}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
