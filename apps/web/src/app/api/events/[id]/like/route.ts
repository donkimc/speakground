import { NextResponse } from "next/server";

import { likeEvent } from "@/lib/engagement";
import { requireMember } from "@/lib/member";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireMember("group.view");
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const result = await likeEvent(member, id);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({
      liked: result.liked,
      likeCount: result.likeCount,
      visitCount: result.visitCount,
    });
  } catch (error) {
    console.error("[events]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not save the like." }, { status: 503 });
  }
}
