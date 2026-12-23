import {
  can,
  canRemove,
  formatChatTime,
  PHOTO_CAPTION_MAX,
  PHOTO_MAX_BYTES,
  PHOTO_MAX_EDGE,
  stripJpegMetadata,
} from "@fluentloop/core";
import {
  addReport,
  appendHomeSlidePhoto,
  deletePhoto,
  findPhoto,
  insertPhoto,
  listEventHostIds,
  listPhotos,
} from "@fluentloop/db";

import { getDb } from "./db";
import { visibleEvent } from "./events";
import type { Member } from "./member";
import { getStorage } from "./storage";

type Result<T = object> = ({ ok: true } & T) | { ok: false; status: number; error: string };

export type PhotoSummary = {
  id: string;
  width: number;
  height: number;
  caption: string;
  eventId: string | null;
  eventTitle: string | null;
};

export type PhotoDetail = PhotoSummary & {
  uploader: string;
  time: string;
  canRemove: boolean;
  mine: boolean;
};

export function albumAvailable(): boolean {
  return getStorage() !== null;
}

export async function loadPhotos(
  member: Member,
  eventId: string | null,
  limit = 60,
): Promise<PhotoSummary[]> {
  const rows = await listPhotos(getDb(), member.groupId, eventId, limit);
  return rows.map((row) => ({
    id: row.id,
    width: row.width,
    height: row.height,
    caption: row.caption,
    eventId: row.eventId,
    eventTitle: row.eventTitle,
  }));
}

export async function loadPhotoNeighbors(
  member: Member,
  photoId: string,
  eventId: string | null,
): Promise<{ previousId: string | null; nextId: string | null }> {
  const rows = await listPhotos(getDb(), member.groupId, eventId, 60);
  const index = rows.findIndex((row) => row.id === photoId);
  if (index < 0) return { previousId: null, nextId: null };
  return {
    previousId: rows[index - 1]?.id ?? null,
    nextId: rows[index + 1]?.id ?? null,
  };
}

export async function loadPhoto(member: Member, photoId: string): Promise<PhotoDetail | null> {
  const row = await findPhoto(getDb(), member.groupId, photoId);
  if (!row) return null;
  return {
    id: row.id,
    width: row.width,
    height: row.height,
    caption: row.caption,
    eventId: row.eventId,
    eventTitle: row.eventTitle,
    uploader: row.uploaderDisplayName?.trim() || row.uploaderName || "Deleted member",
    time: formatChatTime(row.createdAt, new Date()),
    canRemove: canRemove(member, row.uploaderId),
    mine: row.uploaderId === member.userId,
  };
}

/** A JPEG from the upload form, checked and with metadata (EXIF/GPS) removed. */
async function cleanJpeg(file: FormDataEntryValue | null): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!(file instanceof Blob) || file.size === 0 || file.size > PHOTO_MAX_BYTES) return null;
  return stripJpegMetadata(new Uint8Array(await file.arrayBuffer()));
}

/** Errors are learner-facing copy. */
export async function uploadPhoto(member: Member, form: FormData): Promise<Result<{ id: string }>> {
  const storage = getStorage();
  if (!storage) return { ok: false, status: 503, error: "The photo album is not set up yet." };

  const [full, thumb] = await Promise.all([
    cleanJpeg(form.get("photo")),
    cleanJpeg(form.get("thumb")),
  ]);
  if (!full || !thumb) {
    return { ok: false, status: 400, error: "Choose a photo (JPEG, PNG or HEIC from your phone)." };
  }
  const width = Number(form.get("width"));
  const height = Number(form.get("height"));
  const valid = (n: number) => Number.isInteger(n) && n > 0 && n <= PHOTO_MAX_EDGE;
  if (!valid(width) || !valid(height)) {
    return { ok: false, status: 400, error: "That photo is too large. Try another one." };
  }
  const caption = String(form.get("caption") ?? "").trim();
  if (caption.length > PHOTO_CAPTION_MAX) {
    return {
      ok: false,
      status: 400,
      error: `Keep captions under ${PHOTO_CAPTION_MAX} characters.`,
    };
  }
  const eventIdRaw = String(form.get("eventId") ?? "");
  let eventId: string | null = null;
  if (eventIdRaw) {
    const event = await visibleEvent(member, eventIdRaw);
    if (!event) return { ok: false, status: 404, error: "That event no longer exists." };
    const hostIds = await listEventHostIds(getDb(), event.id);
    const isEventHost = hostIds.includes(member.userId) || event.createdBy === member.userId;
    if (!isEventHost && !can(member.role, "active", "events.manage")) {
      return { ok: false, status: 403, error: "A host adds photos for a meetup." };
    }
    eventId = event.id;
  }

  const id = crypto.randomUUID();
  const bucketKey = `photos/${member.groupId}/${id}.jpg`;
  const thumbKey = `photos/${member.groupId}/${id}_thumb.jpg`;
  await Promise.all([
    storage.put(bucketKey, full, "image/jpeg"),
    storage.put(thumbKey, thumb, "image/jpeg"),
  ]);
  await insertPhoto(getDb(), {
    id,
    groupId: member.groupId,
    eventId,
    uploaderId: member.userId,
    bucketKey,
    thumbKey,
    width,
    height,
    caption,
  });
  await appendHomeSlidePhoto(getDb(), {
    groupId: member.groupId,
    photoId: id,
    alt: caption || "Meetup photo",
  });
  return { ok: true, id };
}

/** The image bytes, only for members of the photo's group. */
export async function photoStream(
  member: Member,
  photoId: string,
  size: "full" | "thumb",
): Promise<ReadableStream<Uint8Array> | null> {
  const storage = getStorage();
  if (!storage) return null;
  const row = await findPhoto(getDb(), member.groupId, photoId);
  if (!row) return null;
  return storage.get(size === "thumb" ? row.thumbKey : row.bucketKey);
}

/** Remove the album entry and its files. Used by uploaders, hosts and the report queue. */
export async function removePhotoFiles(groupId: string, photoId: string): Promise<boolean> {
  const keys = await deletePhoto(getDb(), groupId, photoId);
  if (!keys) return false;
  const storage = getStorage();
  if (storage) {
    await Promise.all([storage.remove(keys.bucketKey), storage.remove(keys.thumbKey)]).catch(
      (error: unknown) => {
        // The row is already hidden; a leftover file is not visible to anyone.
        console.error("[photos]", error instanceof Error ? error.message : error);
      },
    );
  }
  return true;
}

export async function removePhoto(member: Member, photoId: string): Promise<Result> {
  const row = await findPhoto(getDb(), member.groupId, photoId);
  if (!row) return { ok: false, status: 404, error: "That photo is already gone." };
  if (!canRemove(member, row.uploaderId)) {
    return { ok: false, status: 403, error: "You can only delete your own photos." };
  }
  await removePhotoFiles(member.groupId, photoId);
  return { ok: true };
}

export async function reportPhoto(member: Member, photoId: string): Promise<Result> {
  const row = await findPhoto(getDb(), member.groupId, photoId);
  if (!row) return { ok: false, status: 404, error: "That photo is already gone." };
  await addReport(getDb(), {
    groupId: member.groupId,
    targetKind: "photo",
    targetId: photoId,
    reporterId: member.userId,
    reason: "",
  });
  return { ok: true };
}
