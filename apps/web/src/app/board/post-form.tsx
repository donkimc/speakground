"use client";

import { POST_BODY_MAX, POST_TITLE_MAX, type PostCategory } from "@fluentloop/core";
import { Button, Input, Label, Textarea } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/** New post (choose a category) or edit one when `postId` is set. */
export function PostForm({
  postId,
  categories,
  initial,
}: {
  postId?: string;
  categories: { value: PostCategory; label: string }[];
  initial: { category: PostCategory; title: string; body: string };
}) {
  const router = useRouter();
  const [category, setCategory] = useState(initial.category);
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState(initial.body);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch(postId ? `/api/posts/${postId}` : "/api/posts", {
          method: postId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(postId ? { title, body } : { category, title, body }),
        });
        const data = (await response.json().catch(() => ({}))) as { id?: string; error?: string };
        if (!response.ok) {
          setError(data.error ?? "Could not save the post.");
          return;
        }
        router.push(`/board/${postId ?? data.id}`);
        router.refresh();
      } catch {
        setError("Could not reach the server.");
      }
    });
  }

  return (
    <form className="space-y-5" onSubmit={onSubmit}>
      {postId ? null : (
        <div className="space-y-2">
          <Label htmlFor="category">Category</Label>
          <select
            id="category"
            className="flex h-11 w-full rounded-lg border border-border bg-card px-3 text-base focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            value={category}
            onChange={(e) => setCategory(e.target.value as PostCategory)}
          >
            {categories.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="title">Title</Label>
        <Input
          id="title"
          required
          maxLength={POST_TITLE_MAX}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="body">Post</Label>
        <Textarea
          id="body"
          required
          className="min-h-48"
          maxLength={POST_BODY_MAX}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </div>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Saving…" : postId ? "Save changes" : "Post"}
      </Button>
    </form>
  );
}
