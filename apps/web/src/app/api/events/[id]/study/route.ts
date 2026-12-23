import { STUDY_INSTRUCTION_MAX } from "@fluentloop/core";
import { NextResponse } from "next/server";
import { z } from "zod";

import { requireMember } from "@/lib/member";
import { generateStudyPack, publishStudyPack } from "@/lib/study";

type Context = { params: Promise<{ id: string }> };

const postSchema = z.object({
  instructions: z.string().max(STUDY_INSTRUCTION_MAX).optional(),
});

/** Generate or regenerate the draft. Takes a while: one strong-model call, up to two tries. */
export async function POST(request: Request, { params }: Context) {
  try {
    const member = await requireMember("study.manage");
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const parsed = postSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json(
        { error: `Keep the instructions under ${STUDY_INSTRUCTION_MAX} characters.` },
        { status: 400 },
      );
    }
    const result = await generateStudyPack(member, id, parsed.data.instructions);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[study]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not make the study pack." }, { status: 503 });
  }
}

const patchSchema = z.object({ published: z.boolean() });

export async function PATCH(request: Request, { params }: Context) {
  try {
    const member = await requireMember("study.manage");
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const parsed = patchSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Choose publish or unpublish." }, { status: 400 });
    }
    const result = await publishStudyPack(member, id, parsed.data.published);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[study]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not update the study pack." }, { status: 503 });
  }
}
