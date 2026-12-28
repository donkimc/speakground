import { AGENT_BODY_MAX_BYTES } from "@fluentloop/core";

import { requireAgent } from "@/lib/agent-auth";
import { serveMcp } from "@/lib/mcp/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > AGENT_BODY_MAX_BYTES) {
    return Response.json({ error: "That request is too large." }, { status: 413 });
  }
  const gate = await requireAgent(request);
  if (!gate.ok) return gate.response;
  return serveMcp(request, gate.agent);
}

function notAllowed() {
  return Response.json(
    { error: "Use POST for this MCP endpoint." },
    { status: 405, headers: { Allow: "POST" } },
  );
}

export const GET = notAllowed;
export const DELETE = notAllowed;
