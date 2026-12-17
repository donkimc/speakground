"use client";

import { Button, Input, Label } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function NewBoardForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="mb-6 space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        startTransition(async () => {
          const response = await fetch("/api/boards", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title }),
          });
          const data = (await response.json().catch(() => ({}))) as { error?: string };
          if (!response.ok) {
            setError(data.error ?? "Could not add the board.");
            return;
          }
          setTitle("");
          router.refresh();
        });
      }}
    >
      <Label htmlFor="board-title">New board title</Label>
      <div className="flex gap-2">
        <Input
          id="board-title"
          required
          maxLength={40}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Button type="submit" disabled={pending}>
          Add
        </Button>
      </div>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
