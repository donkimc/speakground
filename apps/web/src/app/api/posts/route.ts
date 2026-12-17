import { POST_CATEGORIES } from "@fluentloop/core";
import { NextResponse } from "next/server";
import { z } from "zod";

import { createPost } from "@/lib/board";
import { requireMember } from "@/lib/member";

// Lengths are checked again in core cleanPost; these only bound the request.
const bodySchema = z.object({
  category: z.enum(POST_CATEGORIES),
  title: z.string().max(400),
  body: z.string().max(20000),
});

export async function POST(request: Request) {
  try {
    const member = await requireMember("board.post");
    if (member instanceof NextResponse) return member;
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Check the post and try again." }, { status: 400 });
    }
    const result = await createPost(member, parsed.data);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ id: result.id });
  } catch (error) {
    console.error("[board]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not save the post." }, { status: 503 });
  }
}
