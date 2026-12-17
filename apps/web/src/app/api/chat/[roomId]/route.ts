import { NextResponse } from "next/server";
import { z } from "zod";

import { sendMessage } from "@/lib/chat";
import { requireMember } from "@/lib/member";

// Length is checked again in core cleanMessage; this only bounds the request.
const bodySchema = z.object({ body: z.string().max(4000) });

export async function POST(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  try {
    const member = await requireMember("chat.use");
    if (member instanceof NextResponse) return member;
    const { roomId } = await params;

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Write a message first." }, { status: 400 });
    }

    const result = await sendMessage(member, roomId, parsed.data.body);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ message: result.message });
  } catch (error) {
    console.error("[chat]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not send the message." }, { status: 503 });
  }
}
