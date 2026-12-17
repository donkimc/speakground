import { canManage, type Role } from "@fluentloop/core";
import { listMembers } from "@fluentloop/db";
import { NextResponse } from "next/server";
import { z } from "zod";

import { getDb } from "@/lib/db";
import { isRole } from "@/lib/direct-chat";
import { removeEventPerson } from "@/lib/events";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({ userId: z.string().min(1).max(80) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireMember("events.manage");
    if (member instanceof NextResponse) return member;
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Choose a member." }, { status: 400 });
    }
    const { id } = await params;
    const people = await listMembers(getDb(), member.groupId, ["active"]);
    const target = people.find((person) => person.userId === parsed.data.userId);
    const role: Role = target && isRole(target.role) ? target.role : "member";
    if (!target || !canManage(member, { userId: target.userId, role })) {
      return NextResponse.json({ error: "You cannot remove that member." }, { status: 403 });
    }
    const result = await removeEventPerson(member, id, parsed.data.userId);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[events]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not remove that person." }, { status: 503 });
  }
}
