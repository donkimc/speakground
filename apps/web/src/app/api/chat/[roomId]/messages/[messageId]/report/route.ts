import { NextResponse } from "next/server";
import { z } from "zod";

import { reportMessage } from "@/lib/chat";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({ reason: z.string().trim().max(300).default("") });

export async function POST(
  request: Request,
  { params }: { params: Promise<{ roomId: string; messageId: string }> },
) {
  try {
    const member = await requireMember("chat.use");
    if (member instanceof NextResponse) return member;
    const { roomId, messageId } = await params;
    const id = Number(messageId);
    const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
    if (!Number.isSafeInteger(id) || id <= 0 || !parsed.success) {
      return NextResponse.json({ error: "Could not report this message." }, { status: 400 });
    }

    const result = await reportMessage(member, roomId, id, parsed.data.reason);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[chat]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not report this message." }, { status: 503 });
  }
}
