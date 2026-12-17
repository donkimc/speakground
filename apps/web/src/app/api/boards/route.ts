import { cleanBoardTitle } from "@fluentloop/core";
import { insertBoard } from "@fluentloop/db";
import { NextResponse } from "next/server";
import { z } from "zod";

import { getDb } from "@/lib/db";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({ title: z.string().max(80) });

export async function POST(request: Request) {
  const member = await requireMember("board.moderate");
  if (member instanceof NextResponse) return member;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Add a board title." }, { status: 400 });
  }
  const title = cleanBoardTitle(parsed.data.title);
  if (!title.ok) return NextResponse.json({ error: title.error }, { status: 400 });
  await insertBoard(getDb(), {
    id: crypto.randomUUID(),
    groupId: member.groupId,
    title: title.title,
    createdBy: member.userId,
  });
  return NextResponse.json({ ok: true });
}
