import { NextResponse } from "next/server";
import { z } from "zod";

import { deleteRevokedToken, removeAgentToken } from "@/lib/agent-tokens";
import { requireMember } from "@/lib/member";

const querySchema = z.strictObject({
  permanent: z.literal("true").optional(),
});

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const query = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  const permanent = query.success && query.data.permanent === "true";
  try {
    const member = await requireMember("agent.manage");
    if (member instanceof NextResponse) return member;
    if (!query.success) {
      return NextResponse.json({ error: "Check the request." }, { status: 400 });
    }
    const { id } = await params;
    if (permanent) {
      if (!(await deleteRevokedToken(member, id))) {
        return NextResponse.json(
          { error: "Only revoked connections can be deleted." },
          { status: 404 },
        );
      }
      return NextResponse.json({ ok: true });
    }
    if (!(await removeAgentToken(member, id))) {
      return NextResponse.json({ error: "This connection is already off." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[agent-tokens]", error instanceof Error ? error.message : error);
    return NextResponse.json(
      {
        error: permanent ? "Could not delete the connection." : "Could not revoke the connection.",
      },
      { status: 503 },
    );
  }
}
