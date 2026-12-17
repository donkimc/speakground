import { NextResponse } from "next/server";
import { z } from "zod";

import { readUpTo } from "@/lib/chat";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({ lastId: z.number().int().min(0) });

export async function POST(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  try {
    const member = await requireMember("chat.use");
    if (member instanceof NextResponse) return member;
    const { roomId } = await params;

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      return NextResponse.json({ error: "Invalid message id." }, { status: 400 });

    const saved = await readUpTo(member, roomId, parsed.data.lastId);
    if (!saved) return NextResponse.json({ error: "You are not in this chat." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[chat]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not save." }, { status: 503 });
  }
}
