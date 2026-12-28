import {
  AGENT_INLINE_BASE64_MAX,
  AGENT_UPLOAD_MINUTES,
  agentPdfName,
  agentUploadMaxBytes,
  canRemove,
  decodeAgentBase64,
  PHOTO_CAPTION_MAX,
  shellQuote,
} from "@fluentloop/core";
import { findPhoto, updatePhotoCaption } from "@fluentloop/db";
import { z } from "zod";

import {
  checkUploadTarget,
  createUploadTicket,
  saveAgentUpload,
  type SavedUpload,
  uploadStatus,
  type UploadTarget,
} from "../agent-uploads";
import { getDb } from "../db";
import { loadEventFiles } from "../event-files";
import { visibleEvent } from "../events";
import { loadPhotos } from "../photos";
import { done, fail, type McpTool, readTool, type ToolContext, writeTool } from "./tool";

const id = z.string().trim().min(1).max(100);
const eventId = id.describe("Event id from list_events.");
const caption = z.string().trim().max(PHOTO_CAPTION_MAX);

const contentBase64 = z
  .string()
  .min(1)
  .max(AGENT_INLINE_BASE64_MAX)
  .optional()
  .describe(
    "Optional base64 content for a very small file, published immediately. Omit this to get an upload link, which is better for normal files. Never invent or reconstruct file bytes.",
  );

const TRANSFER =
  "Omit contentBase64 to receive a single-use upload link valid for 15 minutes. If you can run shell commands, send the file with the returned curl command. Otherwise give the host the returned browserUrl so they can choose the file. Use get_upload_status to check whether it was published.";

export function savedUploadData(saved: SavedUpload, link: (path: string) => string) {
  const { path, ...rest } = saved;
  return {
    ...rest,
    url: link(path),
    ...(saved.eventId ? { eventUrl: link(`/events/${saved.eventId}`) } : {}),
  };
}

async function upload(context: ToolContext, target: UploadTarget, encoded: string | undefined) {
  const { member, link } = context;
  const checked = await checkUploadTarget(member, target);
  if (!checked.ok) return fail(checked.error);

  const actionTarget = (saved?: SavedUpload) =>
    target.eventId ?? saved?.id ?? (target.kind === "photo" ? target.replaceId : null);

  if (encoded !== undefined) {
    const bytes = decodeAgentBase64(encoded);
    if (!bytes) return fail("contentBase64 must be valid base64.");
    const result = await saveAgentUpload(member, target, bytes);
    if (!result.ok) return fail(result.error);
    return done(savedUploadData(result.saved, link), actionTarget(result.saved));
  }

  const created = createUploadTicket({ tokenId: context.tokenId, member }, target, context.now);
  const uploadUrl = link("/api/mcp/upload");
  const placeholder = target.kind === "pdf" ? "/path/to/your/file.pdf" : "/path/to/your/photo.jpg";
  const curl = [
    "curl --fail-with-body -sS -X PUT",
    shellQuote(uploadUrl),
    "-H",
    shellQuote(`Authorization: Upload ${created.ticket}`),
    "-H",
    shellQuote("Content-Type: application/octet-stream"),
    "--data-binary",
    shellQuote(`@${placeholder}`),
  ].join(" ");

  return done(
    {
      status: "waiting_for_upload",
      uploadId: created.uploadId,
      kind: target.kind,
      eventId: target.eventId,
      replaces: checked.replaces,
      maxBytes: agentUploadMaxBytes(target.kind),
      expiresAt: created.expiresAt.toISOString(),
      uploadUrl,
      method: "PUT",
      headers: { Authorization: `Upload ${created.ticket}` },
      curl,
      browserUrl: `${link("/agent-upload")}#${created.ticket}`,
      instructions: `Nothing is published yet. Send the raw file bytes as the request body, not multipart or base64. The link works once and expires in ${AGENT_UPLOAD_MINUTES} minutes. Replace ${placeholder} with the local file path, or give browserUrl to the host.`,
    },
    actionTarget(),
  );
}

export const mediaTools: McpTool[] = [
  readTool({
    name: "list_event_media",
    description:
      "List the files and photos attached to a meetup, with their ids. Omit eventId to list the newest photos in the whole album.",
    input: {
      eventId: eventId.optional(),
      limit: z.number().int().min(1).max(60).default(30),
    },
    run: async ({ member, link }, input) => {
      if (input.eventId && !(await visibleEvent(member, input.eventId))) {
        return fail("This event no longer exists.");
      }
      const [files, photos] = await Promise.all([
        input.eventId ? loadEventFiles(member, input.eventId) : Promise.resolve([]),
        loadPhotos(member, input.eventId ?? null, input.limit),
      ]);
      return done({
        files: files.map((file) => ({
          ...file,
          url: link(`/api/events/${input.eventId}/files/${file.id}`),
        })),
        photos: photos.map((photo) => ({
          id: photo.id,
          eventId: photo.eventId,
          caption: photo.caption,
          width: photo.width,
          height: photo.height,
          url: link(`/album/${photo.id}`),
        })),
      });
    },
  }),

  writeTool({
    name: "upload_pdf",
    description: `Attach a PDF (up to 8 MB) to a meetup as a downloadable file. To replace an existing PDF, send replaceFileId from list_event_media. ${TRANSFER}`,
    input: {
      eventId,
      fileName: z
        .string()
        .trim()
        .min(1)
        .max(120)
        .optional()
        .describe(
          "File name ending in .pdf. Required for a new file; a replacement keeps the old name if omitted.",
        ),
      replaceFileId: id.optional().describe("Id of an existing PDF on this meetup to replace."),
      contentBase64,
    },
    run: async (context, input) => {
      let fileName = input.fileName;
      if (!fileName && input.replaceFileId) {
        const files = await loadEventFiles(context.member, input.eventId);
        fileName = files.find((file) => file.id === input.replaceFileId)?.name;
        if (!fileName) return fail("That file is not attached to this event.");
      }
      const name = fileName ? agentPdfName(fileName) : null;
      if (!name) return fail("Use a file name ending in .pdf.");
      return upload(
        context,
        {
          kind: "pdf",
          eventId: input.eventId,
          fileName: name,
          replaceId: input.replaceFileId ?? null,
        },
        input.contentBase64,
      );
    },
  }),

  writeTool({
    name: "upload_photo",
    description: `Add a JPEG, PNG, or WebP photo (up to 16 MB) to a meetup or the group album. SpeakGround resizes it, removes location metadata, and adds new photos to the homepage carousel. To replace an existing photo, send replacePhotoId from list_event_media; the replacement gets a new photo id. ${TRANSFER}`,
    input: {
      eventId: eventId
        .optional()
        .describe("Event id from list_events. Omit to add the photo to the general album."),
      caption: caption.optional(),
      replacePhotoId: id.optional().describe("Id of an existing photo to replace."),
      contentBase64,
    },
    run: async (context, input) => {
      let targetEvent = input.eventId ?? null;
      if (input.replacePhotoId) {
        const photo = await findPhoto(getDb(), context.member.groupId, input.replacePhotoId);
        if (!photo) return fail("That photo no longer exists.");
        if (input.eventId && input.eventId !== photo.eventId) {
          return fail("That photo belongs to a different album.");
        }
        targetEvent = photo.eventId;
      }
      return upload(
        context,
        {
          kind: "photo",
          eventId: targetEvent,
          ...(input.caption !== undefined ? { caption: input.caption } : {}),
          replaceId: input.replacePhotoId ?? null,
        },
        input.contentBase64,
      );
    },
  }),

  writeTool({
    name: "update_photo_caption",
    description:
      "Change the caption of an existing album photo. Send an empty caption to clear it.",
    input: { photoId: id, caption },
    run: async ({ member, link }, input) => {
      const db = getDb();
      const photo = await findPhoto(db, member.groupId, input.photoId);
      if (!photo) return fail("That photo no longer exists.");
      if (photo.eventId && !(await visibleEvent(member, photo.eventId))) {
        return fail("That photo no longer exists.");
      }
      if (!canRemove(member, photo.uploaderId)) {
        return fail("You can only change your own photos.");
      }
      if (!(await updatePhotoCaption(db, member.groupId, photo.id, input.caption))) {
        return fail("That photo no longer exists.");
      }
      return done(
        { id: photo.id, caption: input.caption, url: link(`/album/${photo.id}`) },
        photo.id,
      );
    },
  }),

  readTool({
    name: "get_upload_status",
    description: "Check whether the file for an upload link has been published.",
    input: { uploadId: z.uuid() },
    run: async ({ member, tokenId, link }, input) => {
      const action = await uploadStatus({ member, tokenId }, input.uploadId);
      if (!action) {
        return done({
          uploadId: input.uploadId,
          status: "not_uploaded",
          message: "No file has been published with this upload link.",
        });
      }
      if (action.tool !== "upload_pdf" && action.tool !== "upload_photo") {
        return fail("This upload does not exist.");
      }
      if (action.status !== "ok") {
        return done({ uploadId: input.uploadId, status: "uploading" });
      }
      const saved = savedSchema.safeParse(action.result);
      if (!saved.success) return fail("Could not read the upload result.");
      return done({ uploadId: input.uploadId, ...savedUploadData(saved.data, link) });
    },
  }),
];

const savedSchema = z.object({
  status: z.literal("published"),
  id: z.string(),
  kind: z.enum(["pdf", "photo"]),
  replaced: z.boolean(),
  eventId: z.string().nullable(),
  path: z.string(),
});
