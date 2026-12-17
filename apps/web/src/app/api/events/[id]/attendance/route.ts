import { NextResponse } from "next/server";
import { z } from "zod";

import { markAttendance } from "@/lib/attendance";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({ userId: z.string().min(1).max(80), present: z.boolean() });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireMember("events.manage");
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Choose present or absent." }, { status: 400 });
    }
    const result = await markAttendance(member, id, parsed.data.userId, parsed.data.present);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[attendance]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not save attendance." }, { status: 503 });
  }
}
