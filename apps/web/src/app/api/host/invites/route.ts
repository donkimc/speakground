import { NextResponse } from "next/server";
import { z } from "zod";

import { inviteMember } from "@/lib/host";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({
  email: z.string().max(200),
  nickname: z.string().max(80),
});

export async function POST(request: Request) {
  const member = await requireMember("members.review");
  if (member instanceof NextResponse) return member;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter an email and a nickname." }, { status: 400 });
  }
  const result = await inviteMember(member, parsed.data.email, parsed.data.nickname);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
