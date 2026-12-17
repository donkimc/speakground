import { NextResponse } from "next/server";
import { z } from "zod";

import { requestDirectChat } from "@/lib/direct-chat";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({ userId: z.string().min(1).max(80) });

export async function POST(request: Request) {
  try {
    const member = await requireMember("chat.use");
    if (member instanceof NextResponse) return member;
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Choose a member." }, { status: 400 });
    }
    const result = await requestDirectChat(member, parsed.data.userId);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ roomId: result.roomId, state: result.state });
  } catch (error) {
    console.error("[chat]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not start that chat." }, { status: 503 });
  }
}
