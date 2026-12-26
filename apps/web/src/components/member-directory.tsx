"use client";

import type { Locale } from "@fluentloop/core";
import { KoreanHint } from "@fluentloop/ui";
import Link from "next/link";
import { useState } from "react";

import type { MemberListItem } from "@/lib/members";

import { MemberChatButton } from "./member-chat-button";

/** Searchable list of members, with chat actions and host detail links. */
export function MemberDirectory({
  members,
  requests,
  admin,
  hostChat,
  viewerUserId,
  locale,
}: {
  members: MemberListItem[];
  requests: { userId: string; name: string; incoming: boolean }[];
  admin: boolean;
  hostChat: boolean;
  viewerUserId: string;
  locale: Locale;
}) {
  const ko = locale === "ko";
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const matches = members.filter((person) => !needle || person.name.toLowerCase().includes(needle));

  return (
    <div className="space-y-4">
      {locale === "en" ? (
        <KoreanHint>
          {admin ? "멤버를 누르면 활동 기록을 볼 수 있어요." : "별명과 대화 여부만 볼 수 있어요."}
        </KoreanHint>
      ) : (
        <p className="text-sm text-muted-foreground">
          {admin ? "멤버를 누르면 활동 기록을 볼 수 있어요." : "별명과 대화 여부만 볼 수 있어요."}
        </p>
      )}
      <label className="block space-y-1">
        <span className="text-sm font-medium">{ko ? "이름" : "Name"}</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="flex h-11 w-full rounded-lg border border-border bg-card px-3 text-base focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          autoComplete="off"
        />
      </label>
      {matches.length > 0 ? (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {matches.map((person) => (
            <li key={person.userId} className="flex items-center justify-between gap-3 px-4 py-3">
              {admin ? (
                <Link
                  href={`/me/members/${person.userId}`}
                  className="min-w-0 font-medium text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {person.name}
                </Link>
              ) : (
                <span className="min-w-0 font-medium">{person.name}</span>
              )}
              {person.userId === viewerUserId ? null : (
                <MemberChatButton
                  userId={person.userId}
                  chat={person.chat}
                  roomId={person.roomId}
                  host={hostChat}
                  locale={locale}
                />
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          {needle
            ? ko
              ? "그 이름의 멤버가 없어요."
              : "No member with that name."
            : ko
              ? "다른 멤버가 없어요."
              : "No other members yet."}
        </p>
      )}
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
                <MemberChatButton
                  userId={request.userId}
                  chat="pending-in"
                  roomId={null}
                  host={hostChat}
                  locale={locale}
                />
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
