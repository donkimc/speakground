import { NextResponse } from "next/server";

import { removeComment } from "@/lib/board";
import { requireMember } from "@/lib/member";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; commentId: string }> },
) {
  try {
    const member = await requireMember("board.post");
    if (member instanceof NextResponse) return member;
    const { commentId } = await params;
    const result = await removeComment(member, commentId);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[board]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not delete the comment." }, { status: 503 });
  }
}
