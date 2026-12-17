"use client";

import { useEffect, useState } from "react";

type Qr = { image: string; refreshInMs: number; open: boolean };

/** The host's rotating check-in code. Fetches a new one as each expires. */
export function LiveQr({ eventId }: { eventId: string }) {
  const [qr, setQr] = useState<Qr | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch(`/api/events/${encodeURIComponent(eventId)}/qr`, {
          cache: "no-store",
        });
        const data = (await response.json()) as Qr & { error?: string };
        if (cancelled) return;
        if (!response.ok) {
          setError(data.error ?? "Could not load the code.");
          timer = setTimeout(() => void load(), 5000);
          return;
        }
        setError(null);
        setQr(data);
        timer = setTimeout(() => void load(), data.refreshInMs + 250);
      } catch {
        if (cancelled) return;
        setError("Could not reach the server. Retrying…");
        timer = setTimeout(() => void load(), 5000);
      }
    }
    void load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [eventId]);

  return (
    <div className="my-6 flex flex-col items-center gap-3">
      {qr ? (
        // A data URL from our server; next/image adds nothing for a generated code.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={qr.image}
          alt="Check-in QR code for this meetup"
          width={320}
          height={320}
          className="w-full max-w-80 rounded-lg border border-border bg-card"
        />
      ) : (
        <div className="flex aspect-square w-full max-w-80 items-center justify-center rounded-lg border border-border text-sm text-muted-foreground">
          Loading…
        </div>
      )}
      {qr && !qr.open ? (
        <p className="text-sm text-danger" role="status">
          Check-in opens an hour before the start and closes three hours after it.
        </p>
      ) : null}
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
