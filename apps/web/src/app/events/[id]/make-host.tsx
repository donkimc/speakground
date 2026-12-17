"use client";

import { Button } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Names a participant as a host of this meetup. It does not make them an admin. */
export function MakeHost({
  eventId,
  userId,
  name,
}: {
  eventId: string;
  userId: string;
  name: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="inline-flex items-center gap-1">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={() => {
          if (
            !window.confirm(`Make ${name} a host of this meetup? They will not become an admin.`)
          ) {
            return;
          }
          setPending(true);
          setError(null);
          void fetch(`/api/events/${eventId}/hosts`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId }),
          })
            .then(async (response) => {
              const data = (await response.json().catch(() => ({}))) as { error?: string };
              if (!response.ok) {
                setError(data.error ?? "Could not name that host.");
                return;
              }
              router.refresh();
            })
            .catch(() => setError("Could not reach the server."))
            .finally(() => setPending(false));
        }}
      >
        Make host
      </Button>
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </span>
  );
}
