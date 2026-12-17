import { NextResponse } from "next/server";

import { removeMessage } from "@/lib/chat";
import { requireMember } from "@/lib/member";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ roomId: string; messageId: string }> },
) {
  try {
    const member = await requireMember("chat.use");
    if (member instanceof NextResponse) return member;
    const { roomId, messageId } = await params;
    const id = Number(messageId);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json({ error: "That message is already gone." }, { status: 404 });
    }

    const result = await removeMessage(member, roomId, id);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[chat]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not delete the message." }, { status: 503 });
  }
}
