import { NextResponse } from "next/server";

import { requireMember } from "@/lib/member";
import { quizAnswerSchema, submitStudyQuiz } from "@/lib/study";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireMember("study.use");
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const parsed = quizAnswerSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Answer every question." }, { status: 400 });
    }
    const result = await submitStudyQuiz(member, id, parsed.data.answers);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[study]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not score the quiz." }, { status: 503 });
  }
}
