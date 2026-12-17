"use client";

import { CHAT_MESSAGE_MAX, formatChatTime } from "@fluentloop/core";
import type { ChatMessage } from "@fluentloop/db";
import { Button, ChatBubble, Label, Textarea } from "@fluentloop/ui";
import { useCallback, useEffect, useRef, useState } from "react";

type Connection = "connecting" | "live" | "reconnecting";

function merge(current: ChatMessage[], incoming: ChatMessage): ChatMessage[] {
  const index = current.findIndex((message) => message.id === incoming.id);
  if (index >= 0) {
    const next = [...current];
    next[index] = incoming;
    return next;
  }
  const next = [...current, incoming];
  return incoming.id < (current.at(-1)?.id ?? 0) ? next.sort((a, b) => a.id - b.id) : next;
}

export function ChatRoom({
  roomId,
  initialMessages,
  userId,
  canModerate,
}: {
  roomId: string;
  initialMessages: ChatMessage[];
  userId: string;
  canModerate: boolean;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [connection, setConnection] = useState<Connection>("connecting");
  const [openActions, setOpenActions] = useState<number | null>(null);
  const [now, setNow] = useState(() => new Date());
  const listRef = useRef<HTMLOListElement>(null);
  const nearBottom = useRef(true);
  const lastRead = useRef(0);
  const lastId = messages.at(-1)?.id ?? 0;

  // Live updates. EventSource reconnects by itself and sends Last-Event-ID.
  useEffect(() => {
    const after = initialMessages.at(-1)?.id ?? 0;
    const source = new EventSource(`/api/chat/${encodeURIComponent(roomId)}/stream?after=${after}`);
    source.onopen = () => setConnection("live");
    source.onerror = () => setConnection("reconnecting");
    source.addEventListener("message", (event) => {
      const message = JSON.parse((event as MessageEvent<string>).data) as ChatMessage;
      setMessages((current) => merge(current, message));
    });
    source.addEventListener("delete", (event) => {
      const { id } = JSON.parse((event as MessageEvent<string>).data) as { id: number };
      setMessages((current) =>
        current.map((message) => (message.id === id ? { ...message, body: null } : message)),
      );
    });
    return () => source.close();
  }, [roomId, initialMessages]);

  // Keep "today" labels right if the page stays open past midnight.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const markRead = useCallback(
    (id: number) => {
      if (id <= lastRead.current || document.visibilityState !== "visible") return;
      lastRead.current = id;
      void fetch(`/api/chat/${encodeURIComponent(roomId)}/read`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lastId: id }),
      }).catch(() => {});
    },
    [roomId],
  );

  useEffect(() => {
    if (nearBottom.current) {
      listRef.current?.lastElementChild?.scrollIntoView({ block: "end" });
    }
    markRead(lastId);
  }, [lastId, markRead]);

  useEffect(() => {
    const onVisible = () => markRead(lastId);
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [lastId, markRead]);

  function onScroll() {
    const list = listRef.current;
    if (!list) return;
    nearBottom.current = list.scrollHeight - list.scrollTop - list.clientHeight < 120;
  }

  async function send(event: { preventDefault(): void }) {
    event.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      const response = await fetch(`/api/chat/${encodeURIComponent(roomId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: draft }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        message?: ChatMessage;
        error?: string;
      };
      if (!response.ok || !data.message) {
        setError(data.error ?? "Could not send the message.");
        return;
      }
      const sent = data.message;
      nearBottom.current = true;
      setMessages((current) => merge(current, sent));
      setDraft("");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSending(false);
    }
  }

  async function act(message: ChatMessage, action: "delete" | "report") {
    setOpenActions(null);
    setError(null);
    setNotice(null);
    if (action === "delete" && !window.confirm("Delete this message?")) return;
    const base = `/api/chat/${encodeURIComponent(roomId)}/messages/${message.id}`;
    try {
      const response = await fetch(action === "delete" ? base : `${base}/report`, {
        method: action === "delete" ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: action === "delete" ? undefined : JSON.stringify({ reason: "" }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not do that.");
        return;
      }
      if (action === "delete") {
        setMessages((current) =>
          current.map((m) => (m.id === message.id ? { ...m, body: null } : m)),
        );
      } else {
        setNotice("Thanks. The hosts will review this message.");
      }
    } catch {
      setError("Could not reach the server.");
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="sr-only" role="status">
        {connection === "live" ? "Connected" : "Connecting to chat"}
      </p>
      {connection === "reconnecting" ? (
        <p className="mb-2 text-sm text-muted-foreground" aria-hidden="true">
          Reconnecting…
        </p>
      ) : null}

      <ol
        ref={listRef}
        onScroll={onScroll}
        role="log"
        aria-live="polite"
        aria-label="Messages"
        className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-4"
      >
        {messages.length === 0 ? (
          <li className="text-sm text-muted-foreground">No messages yet. Say hello!</li>
        ) : null}
        {messages.map((message) => {
          const mine = message.userId === userId;
          const deleted = message.body === null;
          const canDelete = !deleted && (mine || canModerate);
          const canReport = !deleted && !mine;
          const author = message.author ?? "Deleted member";
          return (
            <li key={message.id}>
              <ChatBubble
                author={author}
                time={formatChatTime(new Date(message.createdAt), now)}
                mine={mine}
                deleted={deleted}
                actions={
                  canDelete || canReport ? (
                    <div className="flex gap-1">
                      {openActions === message.id ? (
                        <>
                          {canDelete ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="text-danger"
                              onClick={() => void act(message, "delete")}
                            >
                              Delete
                            </Button>
                          ) : null}
                          {canReport ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => void act(message, "report")}
                            >
                              Report
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setOpenActions(null)}
                          >
                            Close
                          </Button>
                        </>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-muted-foreground"
                          aria-label={`Options for message from ${mine ? "you" : author}`}
                          onClick={() => setOpenActions(message.id)}
                        >
                          ⋯
                        </Button>
                      )}
                    </div>
                  ) : null
                }
              >
                {message.body}
              </ChatBubble>
            </li>
          );
        })}
      </ol>

      {error ? (
        <p className="mb-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mb-2 text-sm text-success" role="status">
          {notice}
        </p>
      ) : null}

      <form className="flex items-end gap-2 border-t border-border pt-3" onSubmit={send}>
        <div className="flex-1">
          <Label htmlFor="chat-message" className="sr-only">
            Message
          </Label>
          <Textarea
            id="chat-message"
            className="min-h-11"
            rows={1}
            maxLength={CHAT_MESSAGE_MAX}
            placeholder="Write in English!"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              // Enter sends on a keyboard; Shift+Enter adds a line. Phones use the button.
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                void send(event);
              }
            }}
          />
        </div>
        <Button type="submit" disabled={sending || !draft.trim()}>
          Send
        </Button>
      </form>
    </div>
  );
}
