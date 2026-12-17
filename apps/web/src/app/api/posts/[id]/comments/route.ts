import { NextResponse } from "next/server";
import { z } from "zod";

import { addComment } from "@/lib/board";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({ body: z.string().max(4000) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireMember("board.post");
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Write a comment first." }, { status: 400 });
    }
    const result = await addComment(member, id, parsed.data.body);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[board]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not save the comment." }, { status: 503 });
  }
}
