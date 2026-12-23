"use client";

import { Button, Input, KoreanHint, Label } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Person = { userId: string; name: string };

export function InviteMember({
  eventId,
  members,
  invited,
}: {
  eventId: string;
  members: Person[];
  invited: Person[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const invitedIds = new Set(invited.map((person) => person.userId));
  const needle = query.trim().toLowerCase();
  const matches = members
    .filter((person) => !invitedIds.has(person.userId))
    .filter((person) => !needle || person.name.toLowerCase().includes(needle))
    .sort((a, b) => a.name.localeCompare(b.name));

  async function invite(userId: string) {
    setError(null);
    setPendingId(userId);
    try {
      const response = await fetch(`/api/events/${eventId}/invites`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not invite that member.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <section className="mt-6 space-y-3" aria-labelledby="invite-heading">
      <h2 id="invite-heading" className="text-lg font-semibold">
        Invitations
      </h2>
      <KoreanHint>비공개 모임에 초대할 사람이에요.</KoreanHint>
      {invited.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {invited.map((person) => (
            <li
              key={person.userId}
              className="rounded-full border border-border bg-card px-3 py-1 text-sm font-medium"
            >
              {person.name}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No one is invited yet.</p>
      )}
      <div className="space-y-2">
        <Label htmlFor="invite-name">Invite a member</Label>
        <Input
          id="invite-name"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Name"
        />
      </div>
      {matches.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {needle ? "No member with that name." : "Every member is already invited."}
        </p>
      ) : (
        <ul className="max-h-80 space-y-2 overflow-y-auto">
          {matches.map((person) => (
            <li key={person.userId} className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium">{person.name}</span>
              <Button
                type="button"
                size="sm"
                disabled={pendingId !== null}
                onClick={() => void invite(person.userId)}
              >
                {pendingId === person.userId ? "Inviting…" : "Invite"}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
