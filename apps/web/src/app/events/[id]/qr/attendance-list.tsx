"use client";

import { Badge } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { AttendanceRow } from "@/lib/attendance";

/** Going members and walk-ins. Hosts can tick people in by hand. Refreshes every 15 s. */
export function AttendanceList({ eventId, rows }: { eventId: string; rows: AttendanceRow[] }) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const present = rows.filter((row) => row.present).length;

  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 15_000);
    return () => clearInterval(timer);
  }, [router]);

  async function toggle(row: AttendanceRow) {
    setPendingId(row.userId);
    setError(null);
    try {
      const response = await fetch(`/api/events/${encodeURIComponent(eventId)}/attendance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: row.userId, present: !row.present }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) setError(data.error ?? "Could not save attendance.");
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <section className="space-y-3" aria-labelledby="attendance-heading">
      <h2 id="attendance-heading" className="text-lg font-semibold">
        Here {present} of {rows.length}
      </h2>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No one has RSVP&apos;d yet.</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {rows.map((row) => (
            <li key={row.userId}>
              <label className="flex min-h-12 items-center justify-between gap-3 px-4 py-2">
                <span className="flex items-center gap-2">
                  {row.name}
                  {row.method === "qr" ? <Badge variant="muted">QR</Badge> : null}
                </span>
                <input
                  type="checkbox"
                  className="size-5 accent-primary"
                  checked={row.present}
                  disabled={pendingId === row.userId}
                  onChange={() => void toggle(row)}
                  aria-label={`${row.name} is here`}
                />
              </label>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
