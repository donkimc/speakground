import { NextResponse } from "next/server";

import { removeAgentToken } from "@/lib/agent-tokens";
import { requireMember } from "@/lib/member";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireMember("agent.manage");
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    if (!(await removeAgentToken(member, id))) {
      return NextResponse.json({ error: "This connection is already off." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[agent-tokens]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not revoke the connection." }, { status: 503 });
  }
}
