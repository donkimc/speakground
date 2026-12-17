"use client";

import { CHAT_MESSAGE_MAX, formatChatTime } from "@fluentloop/core";
import { Button, ChatBubble, Label, Textarea } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import type { AiTalkMessage } from "@/lib/ai-talk";

export function TalkChat({
  eventId,
  initialMessages,
}: {
  eventId: string;
  initialMessages: AiTalkMessage[];
}) {
  const router = useRouter();
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const now = new Date();

  function send() {
    const body = draft;
    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch(`/api/events/${eventId}/talk`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
          reply?: string;
        };
        if (!response.ok || !data.reply) {
          setError(data.error ?? "The AI did not answer. Try again.");
          return;
        }
        const sentAt = new Date().toISOString();
        setMessages((current) => [
          ...current,
          { id: `local-user-${sentAt}`, role: "user", body: body.trim(), createdAt: sentAt },
          {
            id: `local-ai-${sentAt}`,
            role: "assistant",
            body: data.reply ?? "",
            createdAt: sentAt,
          },
        ]);
        setDraft("");
        router.refresh();
      } catch {
        setError("Could not reach the server.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {messages.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Say something about this topic. The AI will ask the next question.
        </p>
      ) : (
        <ol className="flex flex-col gap-3">
          {messages.map((message) => (
            <li key={message.id}>
              <ChatBubble
                author="AI"
                time={formatChatTime(new Date(message.createdAt), now)}
                mine={message.role === "user"}
              >
                {message.body}
              </ChatBubble>
            </li>
          ))}
        </ol>
      )}
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!pending) send();
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="ai-talk">Your message</Label>
          <Textarea
            id="ai-talk"
            value={draft}
            maxLength={CHAT_MESSAGE_MAX}
            rows={3}
            onChange={(event) => setDraft(event.target.value)}
          />
        </div>
        <Button type="submit" className="w-full" disabled={pending || draft.trim().length === 0}>
          {pending ? "Sending…" : "Send"}
        </Button>
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </div>
  );
}
