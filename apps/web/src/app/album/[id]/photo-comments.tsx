"use client";

import { COMMENT_MAX } from "@fluentloop/core";
import { Button, Label, Textarea } from "@fluentloop/ui";
import { useState } from "react";

import type { PhotoCommentView } from "@/lib/photo-comments";

export function PhotoComments({
  photoId,
  initial,
}: {
  photoId: string;
  initial: PhotoCommentView[];
}) {
  const [comments, setComments] = useState(initial);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit() {
    setError(null);
    setPending(true);
    try {
      const response = await fetch(`/api/photos/${encodeURIComponent(photoId)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        comment?: PhotoCommentView;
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
    <section className="mt-6 space-y-3" aria-labelledby="comments-heading">
      <h2 id="comments-heading" className="text-lg font-semibold">
        Comments
      </h2>
      {comments.length === 0 ? (
        <p className="text-sm text-muted-foreground">No comments yet.</p>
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
        <Label htmlFor="photo-comment">Leave a comment</Label>
        <Textarea
          id="photo-comment"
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
          {pending ? "Saving…" : "Post comment"}
        </Button>
      </form>
    </section>
  );
}
