import { agentUploadMaxBytes } from "@fluentloop/core";
import { findAgentActionByRequest } from "@fluentloop/db";

import {
  authorizeUpload,
  checkUploadTarget,
  completeUpload,
  uploadRequestId,
  uploadTicketFromRequest,
} from "@/lib/agent-uploads";
import { getDb } from "@/lib/db";
import { loadWebEnv } from "@/lib/env";
import { savedUploadData } from "@/lib/mcp/media-tools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

function log(error: unknown) {
  console.error("[agent-upload]", error instanceof Error ? error.message : error);
  return json({ error: "Could not upload that file. Try again." }, 503);
}

/** Details for the browser upload page. */
export async function GET(request: Request) {
  try {
    const auth = await authorizeUpload(uploadTicketFromRequest(request), false);
    if (!auth.ok) return json({ error: auth.error }, auth.status);
    const { ticket, agent } = auth;
    const used = await findAgentActionByRequest(
      getDb(),
      agent.member.groupId,
      agent.tokenId,
      uploadRequestId(ticket.id),
    );
    const checked = await checkUploadTarget(agent.member, ticket.target);
    if (!checked.ok) return json({ error: checked.error }, checked.status);
    return json({
      kind: ticket.target.kind,
      eventTitle: checked.eventTitle,
      fileName: ticket.target.kind === "pdf" ? ticket.target.fileName : null,
      caption: ticket.target.kind === "photo" ? (ticket.target.caption ?? null) : null,
      replaces: checked.replaces,
      replacing: ticket.target.replaceId !== null,
      maxBytes: agentUploadMaxBytes(ticket.target.kind),
      used: used !== null,
    });
  } catch (error) {
    return log(error);
  }
}

/** Publish the raw file sent with a temporary upload ticket. */
export async function PUT(request: Request) {
  try {
    const auth = await authorizeUpload(uploadTicketFromRequest(request), true);
    if (!auth.ok) return json({ error: auth.error }, auth.status);
    const type = request.headers.get("content-type")?.toLowerCase() ?? "";
    if (type.startsWith("multipart/")) {
      return json(
        {
          error:
            "Send the raw file bytes as the request body, for example with curl --data-binary.",
        },
        415,
      );
    }
    const result = await completeUpload(auth.ticket, auth.agent, request);
    if (!result.ok) return json({ error: result.error }, result.status);
    const origin = loadWebEnv().BETTER_AUTH_URL;
    return json(savedUploadData(result.saved, (path) => new URL(path, origin).toString()));
  } catch (error) {
    return log(error);
  }
}

export const POST = PUT;
