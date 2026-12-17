import { JOIN_MODES, JOIN_QUESTION_LIMIT } from "@fluentloop/core";
import { NextResponse } from "next/server";
import { z } from "zod";

import { updateGroupSettings } from "@/lib/host";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({
  name: z.string().trim().min(2, "Name the group.").max(60, "Keep the name under 60 characters."),
  intro: z.string().trim().max(1000, "Keep the intro under 1000 characters."),
  joinMode: z.enum(JOIN_MODES),
  questions: z
    .array(
      z.object({
        text: z.string().trim().min(1, "Questions can't be empty.").max(200),
        required: z.boolean(),
      }),
    )
    .max(JOIN_QUESTION_LIMIT, `Ask at most ${JOIN_QUESTION_LIMIT} questions.`),
});

export async function PUT(request: Request) {
  try {
    const actor = await requireMember("group.settings");
    if (actor instanceof NextResponse) return actor;

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "Check the group settings.";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    await updateGroupSettings(actor, {
      ...parsed.data,
      questions: parsed.data.questions.map((question) => ({
        id: crypto.randomUUID(),
        ...question,
      })),
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[host]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not save the group settings." }, { status: 503 });
  }
}
