"use client";

import { COMMENT_MAX, type Locale } from "@fluentloop/core";
import { Button, KoreanHint, Label, Textarea } from "@fluentloop/ui";
import { useState } from "react";

import type { EventCommentView } from "@/lib/event-comments";

export function EventComments({
  eventId,
  initial,
  locale,
}: {
  eventId: string;
  initial: EventCommentView[];
  locale: Locale;
}) {
  const ko = locale === "ko";
  const [comments, setComments] = useState(initial);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit() {
    setError(null);
    setPending(true);
    try {
      const response = await fetch(`/api/events/${encodeURIComponent(eventId)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        comment?: EventCommentView;
      };
      const saved = data.comment;
      if (!response.ok || !saved) {
        setError(data.error ?? "Could not save the comment.");
        return;
      }
      setComments((current) => [...current, saved]);
      setBody("");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mt-8 space-y-3" aria-labelledby="event-comments-heading">
      <h2 id="event-comments-heading" className="text-lg font-semibold">
        {ko ? "댓글" : "Comments"}
      </h2>
      {locale === "en" ? (
        <KoreanHint>모임에 남긴 댓글이에요. 답글은 아직 없어요.</KoreanHint>
      ) : null}
      {comments.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {ko ? "아직 댓글이 없어요." : "No comments yet."}
        </p>
      ) : (
        <ul className="space-y-3">
          {comments.map((comment) => (
            <li key={comment.id} className="rounded-lg border border-border bg-card px-4 py-3">
              <p className="text-sm font-medium">{comment.author}</p>
              <p className="text-sm text-muted-foreground">{comment.time}</p>
              <p className="mt-1 whitespace-pre-wrap">{comment.body}</p>
            </li>
          ))}
        </ul>
      )}
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <Label htmlFor="event-comment">{ko ? "댓글 남기기" : "Leave a comment"}</Label>
        <Textarea
          id="event-comment"
          value={body}
          maxLength={COMMENT_MAX}
          onChange={(event) => setBody(event.target.value)}
        />
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" className="w-full" disabled={pending || body.trim().length === 0}>
          {pending ? (ko ? "저장 중…" : "Saving…") : ko ? "댓글 올리기" : "Post comment"}
        </Button>
      </form>
    </section>
  );
}
