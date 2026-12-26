"use client";

import {
  EVENT_FILE_MAX_COUNT,
  EVENT_PICTURE_MAX_COUNT,
  type EventVisibility,
  handoutProblem,
  MAX_SERIES_EVENTS,
  type MeetupFormat,
  normalizeHandout,
  type Repeat,
} from "@fluentloop/core";
import { Button, Input, KoreanHint, Label, Textarea } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, useTransition } from "react";

import type { EventInput } from "@/lib/events";

import { LocationField } from "./location-field";
import { uploadMeetupFiles, uploadMeetupPictures } from "./upload-attachments";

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
  format: "in_person",
  visibility: "public",
  meetingUrl: "",
  location: "",
  latitude: null,
  longitude: null,
  startsAt: "",
  durationMinutes: 120,
  capacity: null,
  auditCapacity: null,
};

const selectClass =
  "flex h-11 w-full rounded-lg border border-border bg-card px-3 text-base focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

const AUDIT_SEAT_CHOICES = [5, 10, 20, 30, 50] as const;

function auditSeatChoice(capacity: number | null): string {
  if (capacity === null) return "unlimited";
  if (capacity === 0) return "closed";
  if ((AUDIT_SEAT_CHOICES as readonly number[]).includes(capacity)) return String(capacity);
  return "custom";
}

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
  const pictureInput = useRef<HTMLInputElement>(null);
  const [pictures, setPictures] = useState<File[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [savedId, setSavedId] = useState(eventId);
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
        const id = savedId;
        const response = await fetch(id ? `/api/events/${id}` : "/api/events", {
          method: id ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(id ? form : { ...form, repeat, count }),
        });
        const data = (await response.json().catch(() => ({}))) as { id?: string; error?: string };
        if (!response.ok) {
          setError(data.error ?? "Could not save the event.");
          return;
        }
        const meetupId = id ?? data.id;
        if (!meetupId) {
          setError("Could not save the event.");
          return;
        }
        setSavedId(meetupId);
        if (pictures.length > 0) {
          const pictureError = await uploadMeetupPictures(meetupId, pictures);
          if (pictureError) {
            setError(pictureError);
            return;
          }
          setPictures([]);
        }
        if (files.length > 0) {
          const fileError = await uploadMeetupFiles(meetupId, files);
          if (fileError) {
            setError(fileError);
            return;
          }
          setFiles([]);
        }
        router.push(`/events/${meetupId}`);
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
      <div className="space-y-2">
        <Label htmlFor="visibility">Who can see this meetup</Label>
        <select
          id="visibility"
          className={selectClass}
          value={form.visibility}
          onChange={(e) => update("visibility", e.target.value as EventVisibility)}
        >
          <option value="public">Public — every member</option>
          <option value="private">Private — invited members</option>
        </select>
        <p className="text-sm text-muted-foreground">
          {form.visibility === "private"
            ? "Only hosts and people you invite can see this meetup."
            : "Every member of the group can see this meetup."}
        </p>
        <KoreanHint>
          {form.visibility === "private"
            ? "호스트와 초대한 사람만 볼 수 있어요."
            : "그룹의 모든 멤버가 볼 수 있어요."}
        </KoreanHint>
      </div>
      <div className="space-y-2">
        <Label htmlFor="format">How we meet</Label>
        <select
          id="format"
          className={selectClass}
          value={form.format}
          onChange={(e) => update("format", e.target.value as MeetupFormat)}
        >
          <option value="in_person">In person</option>
          <option value="online">Online</option>
        </select>
      </div>
      {form.format === "online" ? (
        <div className="space-y-2">
          <Label htmlFor="meetingUrl">Meeting link</Label>
          <Input
            id="meetingUrl"
            type="url"
            inputMode="url"
            required
            maxLength={500}
            placeholder="https://"
            value={form.meetingUrl}
            onChange={(e) => update("meetingUrl", e.target.value)}
          />
          <KoreanHint>온라인 모임 링크예요.</KoreanHint>
        </div>
      ) : (
        <LocationField
          location={form.location}
          latitude={form.latitude}
          longitude={form.longitude}
          onChange={onPlace}
        />
      )}
      <div className="space-y-2">
        <Label htmlFor="auditSeats">Audit seats</Label>
        <select
          id="auditSeats"
          className={selectClass}
          value={auditSeatChoice(form.auditCapacity)}
          onChange={(e) => {
            const choice = e.target.value;
            if (choice === "unlimited") update("auditCapacity", null);
            else if (choice === "closed") update("auditCapacity", 0);
            else if (choice === "custom") {
              update(
                "auditCapacity",
                form.auditCapacity && form.auditCapacity > 0 ? form.auditCapacity : 10,
              );
            } else update("auditCapacity", Number(choice));
          }}
        >
          <option value="unlimited">Unlimited</option>
          {AUDIT_SEAT_CHOICES.map((count) => (
            <option key={count} value={count}>
              {count}
            </option>
          ))}
          <option value="custom">A set number</option>
          <option value="closed">Closed</option>
        </select>
        {auditSeatChoice(form.auditCapacity) === "custom" ? (
          <Input
            id="auditSeatCount"
            type="number"
            inputMode="numeric"
            min={1}
            max={300}
            aria-label="Audit seat count"
            value={form.auditCapacity ?? ""}
            onChange={(e) =>
              update("auditCapacity", e.target.value === "" ? 1 : Number(e.target.value))
            }
          />
        ) : null}
        <p className="text-sm text-muted-foreground">
          They study the topic and do not take a live seat.
        </p>
        <KoreanHint>참석 자리 없이 주제만 공부하는 사람이에요.</KoreanHint>
      </div>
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
      <div className="space-y-2">
        <Label htmlFor="pictures">Pictures</Label>
        <p className="text-sm text-muted-foreground">
          Shown on the meetup. Up to {EVENT_PICTURE_MAX_COUNT}.
        </p>
        <KoreanHint>모임 카드에 보이는 사진이에요.</KoreanHint>
        <input
          ref={pictureInput}
          id="pictures"
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          onChange={(e) => {
            const chosen = Array.from(e.target.files ?? []).slice(0, EVENT_PICTURE_MAX_COUNT);
            setPictures(chosen);
          }}
        />
        <Button type="button" variant="secondary" onClick={() => pictureInput.current?.click()}>
          {pictures.length > 0 ? "Replace pictures" : "Upload pictures"}
        </Button>
        {pictures.length > 0 ? (
          <ul className="text-sm">
            {pictures.map((file) => (
              <li key={`${file.name}-${file.size}`}>{file.name}</li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="space-y-2">
        <Label htmlFor="files">Related files</Label>
        <p className="text-sm text-muted-foreground">
          PDF, text, Word, PowerPoint, or zip. Up to {EVENT_FILE_MAX_COUNT}, 8 MB each.
        </p>
        <KoreanHint>참석자가 내려받을 자료예요.</KoreanHint>
        <input
          id="files"
          type="file"
          accept=".pdf,.txt,.doc,.docx,.ppt,.pptx,.zip,application/pdf,text/plain"
          multiple
          className="block w-full text-base"
          onChange={(e) => {
            const chosen = Array.from(e.target.files ?? []).slice(0, EVENT_FILE_MAX_COUNT);
            setFiles(chosen);
          }}
        />
        {files.length > 0 ? (
          <ul className="text-sm">
            {files.map((file) => (
              <li key={`${file.name}-${file.size}`}>{file.name}</li>
            ))}
          </ul>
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
