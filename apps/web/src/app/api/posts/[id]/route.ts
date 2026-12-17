import { NextResponse } from "next/server";
import { z } from "zod";

import { editPost, removePost, setPinned } from "@/lib/board";
import { requireMember } from "@/lib/member";

const bodySchema = z.union([
  z.object({ pinned: z.boolean() }),
  z.object({ title: z.string().max(400), body: z.string().max(20000) }),
]);

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  try {
    const member = await requireMember("board.post");
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Check the post and try again." }, { status: 400 });
    }
    const result =
      "pinned" in parsed.data
        ? await setPinned(member, id, parsed.data.pinned)
        : await editPost(member, id, parsed.data);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[board]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not save the post." }, { status: 503 });
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const member = await requireMember("board.post");
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const result = await removePost(member, id);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[board]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not delete the post." }, { status: 503 });
  }
}
