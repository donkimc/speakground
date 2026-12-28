import { createHmac, timingSafeEqual } from "node:crypto";

import {
  AGENT_UPLOAD_MINUTES,
  agentPdfName,
  agentPhotoFormat,
  agentUploadMaxBytes,
  canRemove,
  canUploadEventPhoto,
  fitWithin,
  isPdf,
  PHOTO_CAPTION_MAX,
  PHOTO_MAX_BYTES,
  PHOTO_MAX_EDGE,
  PHOTO_THUMB_EDGE,
  stripJpegMetadata,
} from "@fluentloop/core";
import {
  findAgentActionByRequest,
  findEventFile,
  findPhoto,
  findRsvp,
  finishAgentAction,
  insertEventFile,
  replaceEventFile,
  replacePhoto,
  startAgentAction,
} from "@fluentloop/db";
import sharp from "sharp";
import { z } from "zod";

import { type Agent, requireAgentById } from "./agent-auth";
import { getDb } from "./db";
import { loadWebEnv } from "./env";
import { visibleEvent } from "./events";
import type { Member } from "./member";
import { uploadPhoto } from "./photos";
import { getStorage } from "./storage";

const id = z.string().trim().min(1).max(100);

export const uploadTargetSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("pdf"),
    eventId: id,
    fileName: z.string().min(1).max(120),
    replaceId: id.nullable(),
  }),
  z.object({
    kind: z.literal("photo"),
    eventId: id.nullable(),
    caption: z.string().trim().max(PHOTO_CAPTION_MAX).optional(),
    replaceId: id.nullable(),
  }),
]);
export type UploadTarget = z.infer<typeof uploadTargetSchema>;

const ticketSchema = z.object({
  id: z.uuid(),
  tokenId: id,
  groupId: z.string().min(1).max(100),
  expiresAt: z.number().int(),
  target: uploadTargetSchema,
});
type Ticket = z.infer<typeof ticketSchema>;

type Failure = { ok: false; status: number; error: string };
type Result<T = object> = ({ ok: true } & T) | Failure;

function problem(status: number, error: string): Failure {
  return { ok: false, status, error };
}

function signature(payload: string): Buffer {
  return createHmac("sha256", loadWebEnv().BETTER_AUTH_SECRET)
    .update(`speakground-agent-upload-v1:${payload}`)
    .digest();
}

export function createUploadTicket(
  agent: Pick<Agent, "tokenId"> & { member: Member },
  target: UploadTarget,
  now: Date,
) {
  const ticket: Ticket = {
    id: crypto.randomUUID(),
    tokenId: agent.tokenId,
    groupId: agent.member.groupId,
    expiresAt: now.getTime() + AGENT_UPLOAD_MINUTES * 60_000,
    target,
  };
  const payload = Buffer.from(JSON.stringify(ticket)).toString("base64url");
  return {
    uploadId: ticket.id,
    ticket: `${payload}.${signature(payload).toString("base64url")}`,
    expiresAt: new Date(ticket.expiresAt),
  };
}

export function readUploadTicket(value: string | null, now = new Date()): Ticket | null {
  if (!value || value.length > 6000) return null;
  const parts = value.split(".");
  if (parts.length !== 2) return null;
  const [payload = "", mac = ""] = parts;
  if (!/^[A-Za-z0-9_-]+$/.test(payload) || !/^[A-Za-z0-9_-]+$/.test(mac)) return null;
  const given = Buffer.from(mac, "base64url");
  const expected = signature(payload);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const parsed = ticketSchema.safeParse(
      JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as unknown,
    );
    if (!parsed.success || parsed.data.expiresAt <= now.getTime()) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function uploadRequestId(uploadId: string): string {
  return `upload-ticket:${uploadId}`;
}

/** Check the destination before accepting or asking for a file. */
export async function checkUploadTarget(
  member: Member,
  target: UploadTarget,
): Promise<Result<{ eventTitle: string | null; replaces: string | null }>> {
  if (!getStorage()) return problem(503, "File storage is not set up yet.");
  const db = getDb();
  let eventTitle: string | null = null;
  if (target.eventId) {
    const event = await visibleEvent(member, target.eventId);
    if (!event) return problem(404, "This event no longer exists.");
    eventTitle = event.title;
  }

  if (target.kind === "pdf") {
    if (!agentPdfName(target.fileName)) return problem(400, "Use a file name ending in .pdf.");
    if (target.replaceId) {
      const file = await findEventFile(db, member.groupId, target.eventId, target.replaceId);
      if (!file) return problem(404, "That file is not attached to this event.");
      if (file.contentType !== "application/pdf") {
        return problem(400, "Only PDF files can be replaced with a PDF.");
      }
      return { ok: true, eventTitle, replaces: file.name };
    }
    return { ok: true, eventTitle, replaces: null };
  }

  if (target.replaceId) {
    const photo = await findPhoto(db, member.groupId, target.replaceId);
    if (!photo) return problem(404, "That photo no longer exists.");
    if (photo.eventId !== target.eventId) {
      return problem(400, "That photo belongs to a different album.");
    }
    if (!canRemove(member, photo.uploaderId)) {
      return problem(403, "You can only replace your own photos.");
    }
    return { ok: true, eventTitle, replaces: photo.caption || "Existing photo" };
  }

  if (target.eventId) {
    const rsvp = await findRsvp(db, target.eventId, member.userId);
    if (!canUploadEventPhoto({ going: rsvp?.status === "going" })) {
      return problem(403, "Join this meetup on SpeakGround to add photos.");
    }
  }
  return { ok: true, eventTitle, replaces: null };
}

function bytesOf(buffer: Buffer): Uint8Array<ArrayBuffer> {
  return new Uint8Array(buffer);
}

async function preparePhoto(bytes: Uint8Array<ArrayBuffer>) {
  if (!agentPhotoFormat(bytes)) return null;
  try {
    const image = sharp(bytes, { limitInputPixels: 60_000_000, failOn: "error" });
    const meta = await image.metadata();
    if (!meta.width || !meta.height) return null;
    const rotated = (meta.orientation ?? 1) >= 5;
    const width = rotated ? meta.height : meta.width;
    const height = rotated ? meta.width : meta.height;
    const fullSize = fitWithin(width, height, PHOTO_MAX_EDGE);
    const thumbSize = fitWithin(width, height, PHOTO_THUMB_EDGE);

    const encode = async (size: { width: number; height: number }) => {
      const output = await sharp(bytes, { limitInputPixels: 60_000_000, failOn: "error" })
        .rotate()
        .resize(size.width, size.height, { fit: "fill" })
        .flatten({ background: "#ffffff" })
        .jpeg({ quality: 85 })
        .toBuffer();
      return stripJpegMetadata(bytesOf(output));
    };
    const full = await encode(fullSize);
    const thumb = await encode(thumbSize);
    if (!full || !thumb || full.byteLength > PHOTO_MAX_BYTES) return null;
    return { full, thumb, ...fullSize };
  } catch {
    return null;
  }
}

async function removeStored(keys: string[]) {
  const storage = getStorage();
  if (!storage) return;
  const results = await Promise.allSettled(keys.map((key) => storage.remove(key)));
  for (const result of results) {
    if (result.status === "rejected") {
      console.error(
        "[agent-upload]",
        result.reason instanceof Error ? result.reason.message : "Could not remove a file.",
      );
    }
  }
}

export type SavedUpload = {
  status: "published";
  id: string;
  kind: "pdf" | "photo";
  replaced: boolean;
  eventId: string | null;
  path: string;
};

/** Validate and publish one PDF or photo for a host agent. */
export async function saveAgentUpload(
  member: Member,
  target: UploadTarget,
  bytes: Uint8Array<ArrayBuffer>,
): Promise<Result<{ saved: SavedUpload }>> {
  const checked = await checkUploadTarget(member, target);
  if (!checked.ok) return checked;
  const storage = getStorage();
  if (!storage) return problem(503, "File storage is not set up yet.");
  if (bytes.byteLength === 0) return problem(400, "Choose a file.");
  const max = agentUploadMaxBytes(target.kind);
  if (bytes.byteLength > max) {
    return problem(413, `Keep the file under ${max / (1024 * 1024)} MB.`);
  }
  const db = getDb();

  if (target.kind === "pdf") {
    if (!isPdf(bytes)) return problem(400, "That file is not a PDF.");
    const name = agentPdfName(target.fileName);
    if (!name) return problem(400, "Use a file name ending in .pdf.");
    const newId = crypto.randomUUID();
    const bucketKey = `files/${member.groupId}/${newId}`;

    if (target.replaceId) {
      const previous = await findEventFile(db, member.groupId, target.eventId, target.replaceId);
      if (!previous) return problem(404, "That file is not attached to this event.");
      await storage.put(bucketKey, bytes, "application/pdf");
      let replaced = false;
      try {
        replaced = await replaceEventFile(db, {
          groupId: member.groupId,
          eventId: target.eventId,
          id: previous.id,
          previousKey: previous.bucketKey,
          name,
          contentType: "application/pdf",
          byteSize: bytes.byteLength,
          bucketKey,
        });
      } catch (error) {
        await removeStored([bucketKey]);
        throw error;
      }
      if (!replaced) {
        await removeStored([bucketKey]);
        return problem(409, "That file changed during the upload. Check the event and try again.");
      }
      await removeStored([previous.bucketKey]);
      return {
        ok: true,
        saved: {
          status: "published",
          id: previous.id,
          kind: "pdf",
          replaced: true,
          eventId: target.eventId,
          path: `/api/events/${target.eventId}/files/${previous.id}`,
        },
      };
    }

    await storage.put(bucketKey, bytes, "application/pdf");
    try {
      await insertEventFile(db, {
        id: newId,
        groupId: member.groupId,
        eventId: target.eventId,
        uploaderId: member.userId,
        name,
        contentType: "application/pdf",
        byteSize: bytes.byteLength,
        bucketKey,
      });
    } catch (error) {
      await removeStored([bucketKey]);
      throw error;
    }
    return {
      ok: true,
      saved: {
        status: "published",
        id: newId,
        kind: "pdf",
        replaced: false,
        eventId: target.eventId,
        path: `/api/events/${target.eventId}/files/${newId}`,
      },
    };
  }

  const photo = await preparePhoto(bytes);
  if (!photo) {
    return problem(400, "Choose a valid JPEG, PNG, or WebP photo.");
  }

  if (target.replaceId) {
    const newId = crypto.randomUUID();
    const bucketKey = `photos/${member.groupId}/${newId}.jpg`;
    const thumbKey = `photos/${member.groupId}/${newId}_thumb.jpg`;
    let previous: Awaited<ReturnType<typeof replacePhoto>>;
    try {
      const stored = await Promise.allSettled([
        storage.put(bucketKey, photo.full, "image/jpeg"),
        storage.put(thumbKey, photo.thumb, "image/jpeg"),
      ]);
      for (const item of stored) {
        if (item.status === "rejected") throw item.reason;
      }
      previous = await replacePhoto(
        db,
        target.replaceId,
        {
          id: newId,
          groupId: member.groupId,
          eventId: target.eventId,
          uploaderId: member.userId,
          bucketKey,
          thumbKey,
          width: photo.width,
          height: photo.height,
          caption: target.caption ?? "",
        },
        target.caption,
      );
    } catch (error) {
      await removeStored([bucketKey, thumbKey]);
      throw error;
    }
    if (!previous) {
      await removeStored([bucketKey, thumbKey]);
      return problem(404, "That photo no longer exists.");
    }
    await removeStored([previous.bucketKey, previous.thumbKey]);
    return {
      ok: true,
      saved: {
        status: "published",
        id: newId,
        kind: "photo",
        replaced: true,
        eventId: target.eventId,
        path: `/album/${newId}`,
      },
    };
  }

  const form = new FormData();
  form.set("photo", new Blob([photo.full], { type: "image/jpeg" }), "photo.jpg");
  form.set("thumb", new Blob([photo.thumb], { type: "image/jpeg" }), "thumb.jpg");
  form.set("width", String(photo.width));
  form.set("height", String(photo.height));
  form.set("caption", target.caption ?? "");
  if (target.eventId) form.set("eventId", target.eventId);
  const uploaded = await uploadPhoto(member, form);
  if (!uploaded.ok) return uploaded;
  return {
    ok: true,
    saved: {
      status: "published",
      id: uploaded.id,
      kind: "photo",
      replaced: false,
      eventId: target.eventId,
      path: `/album/${uploaded.id}`,
    },
  };
}

/** Read a request body without holding more than `max` bytes. */
export async function readUploadBody(
  request: Request,
  max: number,
): Promise<Result<{ bytes: Uint8Array<ArrayBuffer> }>> {
  const tooLarge = () => problem(413, `Keep the file under ${max / (1024 * 1024)} MB.`);
  if (Number(request.headers.get("content-length") ?? 0) > max) return tooLarge();
  if (!request.body) return problem(400, "Choose a file.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) {
        await reader.cancel();
        return tooLarge();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (size === 0) return problem(400, "Choose a file.");
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, bytes };
}

export function uploadTicketFromRequest(request: Request): string | null {
  const match = /^Upload\s+(\S+)$/i.exec(request.headers.get("authorization")?.trim() ?? "");
  return match?.[1] ?? null;
}

/** Resolve a temporary upload ticket to the host who created it. */
export async function authorizeUpload(
  value: string | null,
  countUse: boolean,
): Promise<Result<{ ticket: Ticket; agent: Agent }>> {
  const ticket = readUploadTicket(value);
  if (!ticket) {
    return problem(401, "This upload link is invalid or expired. Ask the AI agent for a new one.");
  }
  const gate = await requireAgentById(ticket.groupId, ticket.tokenId, { countUse });
  if (!gate.ok) {
    if (gate.response.status === 429) {
      return problem(429, "Too many requests. Try again later.");
    }
    return problem(401, "The AI connection for this upload is no longer active.");
  }
  if (gate.agent.scope !== "host") {
    return problem(403, "This token cannot upload files.");
  }
  return { ok: true, ticket, agent: gate.agent };
}

/** Publish the file sent to a temporary upload link. Each link works once. */
export async function completeUpload(
  ticket: Ticket,
  agent: Agent,
  request: Request,
): Promise<Result<{ saved: SavedUpload }>> {
  const body = await readUploadBody(request, agentUploadMaxBytes(ticket.target.kind));
  if (!body.ok) return body;

  const db = getDb();
  const actionId = crypto.randomUUID();
  const started = await startAgentAction(db, {
    id: actionId,
    tokenId: agent.tokenId,
    groupId: agent.member.groupId,
    tool: ticket.target.kind === "pdf" ? "upload_pdf" : "upload_photo",
    requestId: uploadRequestId(ticket.id),
  });
  if (!started.started) {
    return problem(409, "This upload link was already used. Ask the AI agent for a new one.");
  }

  try {
    const result = await saveAgentUpload(agent.member, ticket.target, body.bytes);
    if (!result.ok) {
      await finishAgentAction(db, actionId, { status: "error" });
      return result;
    }
    await finishAgentAction(db, actionId, {
      status: "ok",
      targetId: result.saved.eventId ?? result.saved.id,
      result: result.saved,
    });
    return result;
  } catch (error) {
    await finishAgentAction(db, actionId, { status: "error" });
    throw error;
  }
}

export async function uploadStatus(
  agent: Pick<Agent, "tokenId"> & { member: Member },
  uploadId: string,
) {
  return findAgentActionByRequest(
    getDb(),
    agent.member.groupId,
    agent.tokenId,
    uploadRequestId(uploadId),
  );
}
