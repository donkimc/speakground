import { NextResponse } from "next/server";
import { z } from "zod";

import { reportContent } from "@/lib/board";
import { requireMember } from "@/lib/member";

/** Report the post itself, or one of its comments. */
const bodySchema = z.object({ commentId: z.string().min(1).max(80).optional() });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireMember("board.post");
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "Could not report this." }, { status: 400 });
    }
    const { commentId } = parsed.data;
    const result = commentId
      ? await reportContent(member, "comment", commentId)
      : await reportContent(member, "post", id);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[board]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not report this." }, { status: 503 });
  }
}
