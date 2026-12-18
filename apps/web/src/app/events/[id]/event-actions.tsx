"use client";

import { Button, KoreanHint } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function EventActions({
  eventId,
  myStatus,
  myAttendance,
  auditOpen,
  rsvpOpen,
  cancelled,
  canManage,
  hosting,
}: {
  eventId: string;
  myStatus: string | null;
  myAttendance: "participation" | "audit" | null;
  /** The host opened audit seats for this meetup. */
  auditOpen: boolean;
  rsvpOpen: boolean;
  cancelled: boolean;
  canManage: boolean;
  /** The member created this meetup, so they stay on it. */
  hosting: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function send(url: string, method: "POST" | "PATCH", body: unknown) {
    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        if (!response.ok) {
          setError(data.error ?? "Could not save.");
          return;
        }
        router.refresh();
      } catch {
        setError("Could not reach the server.");
      }
    });
  }

  const joined = myStatus === "going" || myStatus === "waitlist";

  return (
    <div className="space-y-3">
      {joined ? (
        <div className="space-y-2">
          <p className="font-medium" role="status">
            {hosting && myStatus === "going"
              ? "You're hosting."
              : myAttendance === "audit" && myStatus === "going"
                ? "You're auditing."
                : myStatus === "going"
                  ? "You're going."
                  : "You're on the waitlist."}
          </p>
          <KoreanHint>
            {hosting && myStatus === "going"
              ? "만든 모임의 호스트는 참석을 취소할 수 없어요."
              : myAttendance === "audit" && myStatus === "going"
                ? "참석 자리 없이 주제만 공부해요."
                : myStatus === "going"
                  ? "참석으로 등록됐어요."
                  : "대기 명단에 있어요. 자리가 나면 자동으로 참석돼요."}
          </KoreanHint>
          {hosting && myStatus === "going" ? null : (
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              disabled={pending}
              onClick={() => send(`/api/events/${eventId}/rsvp`, "POST", { going: false })}
            >
              {myStatus === "going" ? "I can't go" : "Leave the waitlist"}
            </Button>
          )}
        </div>
      ) : rsvpOpen ? (
        <>
          <Button
            type="button"
            className="w-full"
            disabled={pending}
            onClick={() =>
              send(`/api/events/${eventId}/rsvp`, "POST", {
                going: true,
                attendance: "participation",
              })
            }
          >
            I&apos;m going
          </Button>
          {auditOpen ? (
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              disabled={pending}
              onClick={() =>
                send(`/api/events/${eventId}/rsvp`, "POST", { going: true, attendance: "audit" })
              }
            >
              I&apos;ll audit
            </Button>
          ) : null}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          {cancelled ? "This event was cancelled." : "RSVPs are closed."}
        </p>
      )}

      {canManage ? (
        <>
          <Button
            type="button"
            variant="ghost"
            className={cancelled ? "w-full" : "w-full text-danger"}
            disabled={pending}
            onClick={() => {
              if (!cancelled && !window.confirm("Cancel this event for everyone?")) return;
              send(`/api/events/${eventId}`, "PATCH", { cancelled: !cancelled });
            }}
          >
            {cancelled ? "Restore event" : "Cancel event"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full text-danger"
            disabled={pending}
            onClick={() => {
              if (!window.confirm("Delete this event permanently? This cannot be undone.")) return;
              setError(null);
              startTransition(async () => {
                try {
                  const response = await fetch(`/api/events/${eventId}`, { method: "DELETE" });
                  const data = (await response.json().catch(() => ({}))) as { error?: string };
                  if (!response.ok) {
                    setError(data.error ?? "Could not delete the event.");
                    return;
                  }
                  router.push("/events");
                  router.refresh();
                } catch {
                  setError("Could not reach the server.");
                }
              });
            }}
          >
            Delete event
          </Button>
          <KoreanHint>삭제한 모임은 되돌릴 수 없어요.</KoreanHint>
        </>
      ) : null}

      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
