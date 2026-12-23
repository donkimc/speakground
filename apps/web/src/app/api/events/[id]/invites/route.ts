import { NextResponse } from "next/server";
import { z } from "zod";

import { inviteToEvent } from "@/lib/events";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({ userId: z.string().min(1).max(80) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireMember("events.manage");
    if (member instanceof NextResponse) return member;
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Choose a member." }, { status: 400 });
    }
    const { id } = await params;
    const result = await inviteToEvent(member, id, parsed.data.userId);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[events]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not invite that member." }, { status: 503 });
  }
}
