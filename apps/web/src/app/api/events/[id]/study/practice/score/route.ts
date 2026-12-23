import { NextResponse } from "next/server";

import { requireMember } from "@/lib/member";
import { practiceAnswerSchema, submitStudyPractice } from "@/lib/study";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireMember("study.use");
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const parsed = practiceAnswerSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Answer every question." }, { status: 400 });
    }
    const result = await submitStudyPractice(member, id, parsed.data.answers);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({
      score: result.score,
      total: result.total,
      evaluationEn: result.evaluationEn,
      evaluationKo: result.evaluationKo,
      review: result.review,
    });
  } catch (error) {
    console.error("[study]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not score this practice." }, { status: 503 });
  }
}
