import { NextResponse } from "next/server";
import { z } from "zod";

import { sendAiTalk } from "@/lib/ai-talk";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({ body: z.string() });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireMember("study.use");
    if (member instanceof NextResponse) return member;
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Write a message first." }, { status: 400 });
    }
    const { id } = await params;
    const result = await sendAiTalk(member, id, parsed.data.body);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ reply: result.reply });
  } catch (error) {
    console.error("[event-talk]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "The AI did not answer. Try again." }, { status: 503 });
  }
}
