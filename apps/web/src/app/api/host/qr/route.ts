import { NextResponse } from "next/server";
import { z } from "zod";

import { authorizeQr } from "@/lib/host";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({
  userId: z.string().min(1).max(80),
  authorized: z.boolean(),
});

export async function POST(request: Request) {
  const member = await requireMember("members.review");
  if (member instanceof NextResponse) return member;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose a member." }, { status: 400 });
  }
  const result = await authorizeQr(member, parsed.data.userId, parsed.data.authorized);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
