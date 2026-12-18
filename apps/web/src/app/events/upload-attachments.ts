import { fitWithin, PHOTO_MAX_EDGE, PHOTO_THUMB_EDGE } from "@fluentloop/core";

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

/** Pictures chosen on the meetup form, saved onto that meetup. */
export async function uploadMeetupPictures(eventId: string, files: File[]): Promise<string | null> {
  for (const file of files) {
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
      form.set("eventId", eventId);
      const response = await fetch("/api/photos", { method: "POST", body: form });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) return data.error ?? "Could not upload the photo.";
    } catch {
      return "This photo's format isn't supported on this device. Try a JPEG or PNG.";
    }
  }
  return null;
}

/** Related files chosen on the meetup form. */
export async function uploadMeetupFiles(eventId: string, files: File[]): Promise<string | null> {
  const form = new FormData();
  for (const file of files) form.append("file", file);
  const response = await fetch(`/api/events/${eventId}/files`, { method: "POST", body: form });
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) return data.error ?? "Could not upload that file.";
  return null;
}
