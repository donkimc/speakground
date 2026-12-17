"use client";

import { Button } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function PhotoActions({
  photoId,
  canRemove,
  mine,
}: {
  photoId: string;
  canRemove: boolean;
  mine: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function call(path: string, method: "DELETE" | "POST") {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      try {
        const response = await fetch(path, { method });
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        if (!response.ok) {
          setError(data.error ?? "Could not do that.");
          return;
        }
        if (method === "DELETE") {
          router.push("/album");
          router.refresh();
        } else {
          setNotice("Thanks. The hosts will review this photo.");
        }
      } catch {
        setError("Could not reach the server.");
      }
    });
  }

  return (
    <div className="mt-6 space-y-2">
      <div className="flex gap-2">
        {canRemove ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-danger"
            disabled={pending}
            onClick={() => {
              if (!window.confirm("Delete this photo?")) return;
              call(`/api/photos/${photoId}`, "DELETE");
            }}
          >
            Delete
          </Button>
        ) : null}
        {mine ? null : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => call(`/api/photos/${photoId}/report`, "POST")}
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
    </div>
  );
}
