import { NextResponse } from "next/server";
import { z } from "zod";

import { requireMember } from "@/lib/member";
import { saveStudyCard } from "@/lib/study";

const bodySchema = z.object({ term: z.string().min(1).max(80) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireMember("study.use");
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Choose a card." }, { status: 400 });
    const result = await saveStudyCard(member, id, parsed.data.term);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[study]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not save the card." }, { status: 503 });
  }
}
