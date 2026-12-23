import { NextResponse } from "next/server";

import { requireMember } from "@/lib/member";
import { practiceStartSchema, startStudyPractice } from "@/lib/study";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireMember("study.use");
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const parsed = practiceStartSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Choose how many questions to practice." },
        { status: 400 },
      );
    }
    const result = await startStudyPractice(member, id, parsed.data.count);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ questions: result.questions });
  } catch (error) {
    console.error("[study]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not start practice." }, { status: 503 });
  }
}
