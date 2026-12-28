import { NextResponse } from "next/server";

import { agentTokenInputSchema, createAgentToken, loadAgentConnections } from "@/lib/agent-tokens";
import { requireMember } from "@/lib/member";

export const dynamic = "force-dynamic";

export async function GET() {
  const member = await requireMember("agent.manage");
  if (member instanceof NextResponse) return member;
  return NextResponse.json(await loadAgentConnections(member));
}

export async function POST(request: Request) {
  try {
    const member = await requireMember("agent.manage");
    if (member instanceof NextResponse) return member;
    const parsed = agentTokenInputSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      const error = parsed.error.issues[0]?.message ?? "Check the connection details.";
      return NextResponse.json({ error }, { status: 400 });
    }
    const result = await createAgentToken(member, parsed.data);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(
      { id: result.id, token: result.token },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[agent-tokens]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not create the connection." }, { status: 503 });
  }
}
