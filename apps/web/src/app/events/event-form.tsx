"use client";

import { handoutProblem, MAX_SERIES_EVENTS, normalizeHandout, type Repeat } from "@fluentloop/core";
import { Button, Input, KoreanHint, Label, Textarea } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, useTransition } from "react";

import type { EventInput } from "@/lib/events";

import { LocationField } from "./location-field";

const REPEAT_LABEL: Record<Repeat, string> = {
  once: "Does not repeat",
  weekly: "Every week",
  biweekly: "Every 2 weeks",
  monthly: "Every month",
};

const EMPTY: EventInput = {
  title: "",
  topic: "",
  description: "",
  handoutMd: "",
  location: "",
  latitude: null,
  longitude: null,
  startsAt: "",
  durationMinutes: 120,
  capacity: null,
};

const selectClass =
  "flex h-11 w-full rounded-lg border border-border bg-card px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

/** Create a meetup (optionally a series), or edit one when `eventId` is set. */
export function EventForm({ eventId, initial }: { eventId?: string; initial?: EventInput }) {
  const router = useRouter();
  const [form, setForm] = useState<EventInput>(initial ?? EMPTY);
  const [repeat, setRepeat] = useState<Repeat>("once");
  const [count, setCount] = useState(4);
  const [outlineName, setOutlineName] = useState<string | null>(
    initial?.handoutMd ? "Outline saved" : null,
  );
  const outlineInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const onPlace = useCallback((place: Pick<EventInput, "location" | "latitude" | "longitude">) => {
    setForm((current) => ({ ...current, ...place }));
  }, []);

  function update<K extends keyof EventInput>(key: K, value: EventInput[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch(eventId ? `/api/events/${eventId}` : "/api/events", {
          method: eventId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(eventId ? form : { ...form, repeat, count }),
        });
        const data = (await response.json().catch(() => ({}))) as { id?: string; error?: string };
        if (!response.ok) {
          setError(data.error ?? "Could not save the event.");
          return;
        }
        router.push(`/events/${eventId ?? data.id}`);
        router.refresh();
      } catch {
        setError("Could not reach the server.");
      }
    });
  }

  return (
    <form className="space-y-5" onSubmit={onSubmit}>
      <div className="space-y-2">
        <Label htmlFor="title">Title</Label>
        <Input
          id="title"
          required
          maxLength={80}
          placeholder="Saturday English Meetup"
          value={form.title}
          onChange={(e) => update("title", e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="topic">Conversation topic</Label>
        <Input
          id="topic"
          maxLength={120}
          placeholder="Travel mishaps"
          value={form.topic}
          onChange={(e) => update("topic", e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="startsAt">Starts (Korea time)</Label>
        <Input
          id="startsAt"
          type="datetime-local"
          required
          value={form.startsAt}
          onChange={(e) => update("startsAt", e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="duration">Length</Label>
          <select
            id="duration"
            className={selectClass}
            value={form.durationMinutes}
            onChange={(e) => update("durationMinutes", Number(e.target.value))}
          >
            {[60, 90, 120, 150, 180, 240].map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes % 60 === 0 ? `${minutes / 60} h` : `${Math.floor(minutes / 60)} h 30 min`}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="capacity">Seats</Label>
          <Input
            id="capacity"
            type="number"
            inputMode="numeric"
            min={2}
            max={300}
            placeholder="No limit"
            value={form.capacity ?? ""}
            onChange={(e) =>
              update("capacity", e.target.value === "" ? null : Number(e.target.value))
            }
          />
        </div>
      </div>
      <LocationField
        location={form.location}
        latitude={form.latitude}
        longitude={form.longitude}
        onChange={onPlace}
      />
      <div className="space-y-2">
        <Label htmlFor="description">Summary</Label>
        <Textarea
          id="description"
          maxLength={2000}
          placeholder="A short note people see before they join."
          value={form.description}
          onChange={(e) => update("description", e.target.value)}
        />
        <KoreanHint>참석하기 전에 짧게 보이는 소개예요.</KoreanHint>
      </div>
      <div className="space-y-2">
        <Label htmlFor="outline">Topic outline</Label>
        <p className="text-sm text-muted-foreground">
          Upload a Markdown file. Members open it from the meetup page.
        </p>
        <KoreanHint>주제 개요를 마크다운 파일로 올릴 수 있어요.</KoreanHint>
        <input
          ref={outlineInput}
          id="outline"
          type="file"
          accept=".md,text/markdown"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (!file.name.toLowerCase().endsWith(".md")) {
              setError("Upload a Markdown file (.md).");
              return;
            }
            void file.text().then((text) => {
              const outline = normalizeHandout(text);
              const problem = handoutProblem(outline);
              if (!outline) {
                setError("That file is empty.");
                return;
              }
              if (problem === "long") {
                setError("That outline is too long.");
                return;
              }
              if (problem === "binary") {
                setError("Upload a Markdown text file.");
                return;
              }
              setError(null);
              update("handoutMd", outline);
              setOutlineName(file.name);
            });
          }}
        />
        <Button type="button" variant="secondary" onClick={() => outlineInput.current?.click()}>
          {outlineName ? "Replace outline" : "Upload .md file"}
        </Button>
        {outlineName ? <p className="text-sm">{outlineName}</p> : null}
        {form.handoutMd ? (
          <Button
            type="button"
            variant="ghost"
            className="text-danger"
            onClick={() => {
              update("handoutMd", "");
              setOutlineName(null);
              if (outlineInput.current) outlineInput.current.value = "";
            }}
          >
            Remove outline
          </Button>
        ) : null}
      </div>

      {eventId ? null : (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="repeat">Repeat</Label>
            <select
              id="repeat"
              className={selectClass}
              value={repeat}
              onChange={(e) => setRepeat(e.target.value as Repeat)}
            >
              {(Object.keys(REPEAT_LABEL) as Repeat[]).map((value) => (
                <option key={value} value={value}>
                  {REPEAT_LABEL[value]}
                </option>
              ))}
            </select>
          </div>
          {repeat === "once" ? null : (
            <div className="space-y-2">
              <Label htmlFor="count">How many</Label>
              <select
                id="count"
                className={selectClass}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
              >
                {Array.from({ length: MAX_SERIES_EVENTS - 1 }, (_, i) => i + 2).map((n) => (
                  <option key={n} value={n}>
                    {n} events
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Saving…" : eventId ? "Save changes" : "Create meetup"}
      </Button>
    </form>
  );
}
