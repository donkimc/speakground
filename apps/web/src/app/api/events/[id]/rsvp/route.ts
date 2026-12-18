import { ATTENDANCES } from "@fluentloop/core";
import { NextResponse } from "next/server";
import { z } from "zod";

import { rsvp } from "@/lib/events";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({
  going: z.boolean(),
  attendance: z.enum(ATTENDANCES).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireMember("events.rsvp");
    if (member instanceof NextResponse) return member;
    const { id } = await params;

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Choose going or not going." }, { status: 400 });
    }

    const result = await rsvp(member, id, parsed.data.going, parsed.data.attendance);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ status: result.status });
  } catch (error) {
    console.error("[events]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not save your RSVP." }, { status: 503 });
  }
}
