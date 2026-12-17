import { TRANSCRIPT_MAX } from "@fluentloop/core";
import { NextResponse } from "next/server";
import { z } from "zod";

import { createConversationReview } from "@/lib/conversation-review";
import { requireMember } from "@/lib/member";

type Context = { params: Promise<{ id: string }> };

const postSchema = z.object({
  transcript: z.string().max(TRANSCRIPT_MAX),
});

export const maxDuration = 60;

/** Review a pasted meetup transcript. One strong-model call, up to two tries. */
export async function POST(request: Request, { params }: Context) {
  try {
    const member = await requireMember("events.manage");
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const parsed = postSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "This transcript is too long. Keep it under 80,000 characters." },
        { status: 400 },
      );
    }
    const result = await createConversationReview(member, id, parsed.data.transcript);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[conversation]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not review this conversation." }, { status: 503 });
  }
}
