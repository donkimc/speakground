import { NextResponse } from "next/server";

import { createEvents, createEventSchema } from "@/lib/events";
import { requireMember } from "@/lib/member";

export async function POST(request: Request) {
  try {
    const actor = await requireMember("events.manage");
    if (actor instanceof NextResponse) return actor;

    const parsed = createEventSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "Check the event details.";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const id = await createEvents(actor, parsed.data);
    return NextResponse.json({ id });
  } catch (error) {
    console.error("[events]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not create the event." }, { status: 503 });
  }
}
