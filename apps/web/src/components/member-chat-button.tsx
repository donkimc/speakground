"use client";

import type { Locale } from "@fluentloop/core";
import { Button } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { MemberChatState } from "@/lib/members";

/** Ask to chat, open an accepted chat, or wait for a reply. */
export function MemberChatButton({
  userId,
  chat,
  roomId,
  host,
  locale,
}: {
  userId: string;
  chat: MemberChatState;
  roomId: string | null;
  host: boolean;
  locale: Locale;
}) {
  const ko = locale === "ko";
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function post(url: string, body: unknown, goToRoom: boolean) {
    setPending(true);
    setError(null);
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        roomId?: string | null;
      };
      if (!response.ok) {
        setError(data.error ?? "Could not update that chat.");
        return;
      }
      if (goToRoom && data.roomId) {
        router.push(`/chat/${data.roomId}`);
        return;
      }
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setPending(false);
    }
  }

  if (chat === "accepted" && roomId) {
    return (
      <Button type="button" size="sm" onClick={() => router.push(`/chat/${roomId}`)}>
        {ko ? "대화 열기" : "Open chat"}
      </Button>
    );
  }
  if (chat === "pending-out") {
    return <span className="text-sm text-muted-foreground">{ko ? "수락 대기" : "Waiting"}</span>;
  }
  if (chat === "pending-in") {
    return (
      <span className="flex flex-col items-end gap-1">
        <span className="flex gap-2">
          <Button
            type="button"
            size="sm"
            disabled={pending}
            onClick={() => void post("/api/chat/direct/respond", { userId, accept: true }, true)}
          >
            {ko ? "수락" : "Accept"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() => void post("/api/chat/direct/respond", { userId, accept: false }, false)}
          >
            {ko ? "거절" : "Decline"}
          </Button>
        </span>
        {error ? (
          <span className="text-sm text-danger" role="alert">
            {error}
          </span>
        ) : null}
      </span>
    );
  }

  return (
    <span className="flex flex-col items-end gap-1">
      <Button
        type="button"
        size="sm"
        disabled={pending}
        onClick={() => void post("/api/chat/direct", { userId }, host)}
      >
        {host ? (ko ? "메시지" : "Message") : ko ? "대화 요청" : "Ask to chat"}
      </Button>
      {error ? (
        <span className="text-sm text-danger" role="alert">
          {error}
        </span>
      ) : null}
    </span>
  );
}
