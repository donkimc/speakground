"use client";

import { COMMENT_MAX } from "@fluentloop/core";
import { Button, Label, Textarea } from "@fluentloop/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import type { PostDetail } from "@/lib/board";

export function PostActions({ post }: { post: PostDetail }) {
  const router = useRouter();
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function call(url: string, method: string, body?: unknown, after?: () => void) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      try {
        const response = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        if (!response.ok) {
          setError(data.error ?? "Could not do that.");
          return;
        }
        after?.();
        router.refresh();
      } catch {
        setError("Could not reach the server.");
      }
    });
  }

  const base = `/api/posts/${post.id}`;

  return (
    <div className="mt-6 space-y-8">
      <div className="flex flex-wrap gap-2">
        {post.canEdit ? (
          <Button asChild variant="secondary" size="sm">
            <Link href={`/board/${post.id}/edit`}>Edit</Link>
          </Button>
        ) : null}
        {post.canPin ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={pending}
            onClick={() => call(base, "PATCH", { pinned: !post.pinned })}
          >
            {post.pinned ? "Unpin" : "Pin"}
          </Button>
        ) : null}
        {post.canRemove ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-danger"
            disabled={pending}
            onClick={() => {
              if (!window.confirm("Delete this post?")) return;
              call(base, "DELETE", undefined, () => router.push("/board"));
            }}
          >
            Delete
          </Button>
        ) : null}
        {post.mine ? null : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() =>
              call(`${base}/report`, "POST", {}, () =>
                setNotice("Thanks. The hosts will review this post."),
              )
            }
          >
            Report
          </Button>
        )}
      </div>

      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="text-sm text-success" role="status">
          {notice}
        </p>
      ) : null}

      <section className="space-y-4" aria-labelledby="comments-heading">
        <h2 id="comments-heading" className="text-lg font-semibold">
          Comments ({post.comments.filter((c) => c.body !== null).length})
        </h2>
        <ul className="space-y-3">
          {post.comments.map((item) => (
            <li
              key={item.id}
              className="space-y-1 rounded-lg border border-border bg-card px-4 py-3"
            >
              <p className="text-xs text-muted-foreground">
                {item.author} · {item.time}
              </p>
              {item.body === null ? (
                <p className="text-sm text-muted-foreground italic">Comment deleted</p>
              ) : (
                <p className="text-sm whitespace-pre-wrap">{item.body}</p>
              )}
              {item.body !== null && (item.canRemove || !item.mine) ? (
                <div className="flex gap-1">
                  {item.canRemove ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-danger"
                      disabled={pending}
                      onClick={() => {
                        if (!window.confirm("Delete this comment?")) return;
                        call(`${base}/comments/${item.id}`, "DELETE");
                      }}
                    >
                      Delete
                    </Button>
                  ) : null}
                  {item.mine ? null : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2"
                      disabled={pending}
                      onClick={() =>
                        call(`${base}/report`, "POST", { commentId: item.id }, () =>
                          setNotice("Thanks. The hosts will review this comment."),
                        )
                      }
                    >
                      Report
                    </Button>
                  )}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            call(`${base}/comments`, "POST", { body: comment }, () => setComment(""));
          }}
        >
          <Label htmlFor="comment">Add a comment</Label>
          <Textarea
            id="comment"
            className="min-h-20"
            required
            maxLength={COMMENT_MAX}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          <Button type="submit" disabled={pending || !comment.trim()}>
            Comment
          </Button>
        </form>
      </section>
    </div>
  );
}
