import { EVENT_FILE_MAX_BYTES, eventFileKind } from "@fluentloop/core";
import { findEventFile, insertEventFile, listEventFiles } from "@fluentloop/db";

import { getDb } from "./db";
import { visibleEvent } from "./events";
import type { Member } from "./member";
import { getStorage } from "./storage";

type Result<T = object> = ({ ok: true } & T) | { ok: false; status: number; error: string };

export type EventFileLink = { id: string; name: string; byteSize: number };

export async function loadEventFiles(member: Member, eventId: string): Promise<EventFileLink[]> {
  if (!(await visibleEvent(member, eventId))) return [];
  const rows = await listEventFiles(getDb(), member.groupId, eventId);
  return rows.map((row) => ({ id: row.id, name: row.name, byteSize: row.byteSize }));
}

export async function uploadEventFile(
  member: Member,
  eventId: string,
  file: FormDataEntryValue | null,
): Promise<Result<{ id: string }>> {
  const storage = getStorage();
  if (!storage) return { ok: false, status: 503, error: "File storage is not set up yet." };
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, status: 400, error: "Choose a file." };
  }
  if (file.size > EVENT_FILE_MAX_BYTES) {
    return { ok: false, status: 400, error: "Keep each file under 8 MB." };
  }
  const kind = eventFileKind(file.name);
  if (!kind) {
    return { ok: false, status: 400, error: "Use a PDF, text, Word, PowerPoint, or zip file." };
  }
  const event = await visibleEvent(member, eventId);
  if (!event) return { ok: false, status: 404, error: "This event no longer exists." };

  const id = crypto.randomUUID();
  const bucketKey = `files/${member.groupId}/${id}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  await storage.put(bucketKey, bytes, kind.contentType);
  await insertEventFile(getDb(), {
    id,
    groupId: member.groupId,
    eventId,
    uploaderId: member.userId,
    name: kind.name,
    contentType: kind.contentType,
    byteSize: bytes.byteLength,
    bucketKey,
  });
  return { ok: true, id };
}

export async function eventFileStream(
  member: Member,
  eventId: string,
  fileId: string,
): Promise<{ name: string; contentType: string; body: ReadableStream<Uint8Array> } | null> {
  const storage = getStorage();
  if (!storage) return null;
  if (!(await visibleEvent(member, eventId))) return null;
  const row = await findEventFile(getDb(), member.groupId, eventId, fileId);
  if (!row) return null;
  const body = await storage.get(row.bucketKey);
  if (!body) return null;
  return { name: row.name, contentType: row.contentType, body };
}

export function fileDownloadName(name: string): string {
  const ascii = name.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "file";
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
