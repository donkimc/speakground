"use client";

import type { Locale } from "@fluentloop/core";
import { Button, KoreanHint } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Person = { userId: string; name: string };

export function FindMember({
  members,
  requests,
  host,
  locale,
}: {
  members: Person[];
  requests: (Person & { incoming: boolean })[];
  host: boolean;
  locale: Locale;
}) {
  const ko = locale === "ko";
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const needle = query.trim().toLowerCase();
  const matches = members
    .filter((person) => !needle || person.name.toLowerCase().includes(needle))
    .sort((a, b) => a.name.localeCompare(b.name));

  async function post(url: string, body: unknown, goToRoom: boolean) {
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
      setPendingId(null);
    }
  }

  return (
    <section className="mb-8 space-y-3" aria-labelledby="find-heading">
      <h2 id="find-heading" className="text-lg font-semibold">
        {ko ? "멤버 찾기" : "Find a member"}
      </h2>
      {locale === "en" ? (
        <KoreanHint>
          {host ? "호스트는 바로 대화를 시작할 수 있어요." : "상대가 수락해야 대화가 시작돼요."}
        </KoreanHint>
      ) : (
        <p className="text-sm text-muted-foreground">
          {host ? "호스트는 바로 대화를 시작할 수 있어요." : "상대가 수락해야 대화가 시작돼요."}
        </p>
      )}
      <label className="block space-y-1">
        <span className="text-sm font-medium">{ko ? "이름" : "Name"}</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="flex h-11 w-full rounded-lg border border-border bg-card px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          autoComplete="off"
        />
      </label>
      {matches.length > 0 ? (
        <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-card">
          {matches.map((person) => (
            <li key={person.userId} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="font-medium">{person.name}</span>
              <Button
                type="button"
                size="sm"
                disabled={pendingId === person.userId}
                onClick={() => {
                  setPendingId(person.userId);
                  void post("/api/chat/direct", { userId: person.userId }, host);
                }}
              >
                {host ? (ko ? "메시지" : "Message") : ko ? "대화 요청" : "Ask to chat"}
              </Button>
            </li>
          ))}
        </ul>
      ) : needle ? (
        <p className="text-sm text-muted-foreground">
          {ko ? "그 이름의 멤버가 없어요." : "No member with that name."}
        </p>
      ) : null}
      {requests.length > 0 ? (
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
                <span className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={pendingId === request.userId}
                    onClick={() => {
                      setPendingId(request.userId);
                      void post(
                        "/api/chat/direct/respond",
                        { userId: request.userId, accept: true },
                        true,
                      );
                    }}
                  >
                    {ko ? "수락" : "Accept"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={pendingId === request.userId}
                    onClick={() => {
                      setPendingId(request.userId);
                      void post(
                        "/api/chat/direct/respond",
                        { userId: request.userId, accept: false },
                        false,
                      );
                    }}
                  >
                    {ko ? "거절" : "Decline"}
                  </Button>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
