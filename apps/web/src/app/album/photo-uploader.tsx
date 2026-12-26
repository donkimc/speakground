"use client";

import { fitWithin, PHOTO_CAPTION_MAX, PHOTO_MAX_EDGE, PHOTO_THUMB_EDGE } from "@fluentloop/core";
import { Button, Input, KoreanHint, Label } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

/**
 * Resize in the browser and re-encode as JPEG. Drawing to a canvas drops EXIF
 * (including GPS location); the server strips metadata again anyway.
 */
async function encode(
  bitmap: ImageBitmap,
  maxEdge: number,
): Promise<{ blob: Blob; width: number; height: number }> {
  const size = fitWithin(bitmap.width, bitmap.height, maxEdge);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.drawImage(bitmap, 0, 0, size.width, size.height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85),
  );
  if (!blob) throw new Error("encode");
  return { blob, ...size };
}

export function PhotoUploader({
  events,
  defaultEventId,
  locked = false,
}: {
  events: { id: string; label: string }[];
  defaultEventId: string;
  /** This meetup only. People who joined add its photos from the event page. */
  locked?: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [eventId, setEventId] = useState(defaultEventId);
  const [caption, setCaption] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(files: FileList) {
    setBusy(true);
    setError(null);
    let done = 0;
    for (const file of Array.from(files).slice(0, 10)) {
      setStatus(`Uploading ${done + 1} of ${Math.min(files.length, 10)}…`);
      try {
        const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
        const [full, thumb] = await Promise.all([
          encode(bitmap, PHOTO_MAX_EDGE),
          encode(bitmap, PHOTO_THUMB_EDGE),
        ]);
        bitmap.close();
        const form = new FormData();
        form.set("photo", full.blob, "photo.jpg");
        form.set("thumb", thumb.blob, "thumb.jpg");
        form.set("width", String(full.width));
        form.set("height", String(full.height));
        form.set("caption", caption);
        const meetupId = locked ? defaultEventId : eventId;
        if (meetupId) form.set("eventId", meetupId);
        const response = await fetch("/api/photos", { method: "POST", body: form });
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        if (!response.ok) {
          setError(data.error ?? "Could not upload the photo.");
          break;
        }
        done += 1;
      } catch {
        setError("This photo's format isn't supported on this device. Try a JPEG or PNG.");
        break;
      }
    }
    setBusy(false);
    setStatus(done > 0 ? `Uploaded ${done} photo${done === 1 ? "" : "s"}.` : null);
    setCaption("");
    if (input.current) input.current.value = "";
    if (done > 0) router.refresh();
  }

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card px-4 py-4">
      {locked ? (
        <p className="text-sm font-medium">Add a photo for this meetup</p>
      ) : (
        <div className="space-y-2">
          <Label htmlFor="photo-event">Meetup</Label>
          <select
            id="photo-event"
            className="flex h-11 w-full rounded-lg border border-border bg-card px-3 text-base focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
          >
            <option value="">Not from a meetup</option>
            {events.map((event) => (
              <option key={event.id} value={event.id}>
                {event.label}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="photo-caption">Caption (optional)</Label>
        <Input
          id="photo-caption"
          maxLength={PHOTO_CAPTION_MAX}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
        />
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) void upload(e.target.files);
        }}
      />
      <Button
        type="button"
        className="w-full"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        {busy ? "Uploading…" : "Add photos"}
      </Button>
      <KoreanHint>
        사진의 위치 정보는 자동으로 지워져요. 최대 10장까지 한 번에 올릴 수 있어요.
      </KoreanHint>
      {status ? (
        <p className="text-sm text-muted-foreground" role="status">
          {status}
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
