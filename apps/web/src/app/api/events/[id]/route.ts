import { NextResponse } from "next/server";
import { z } from "zod";

import {
  deleteEventPermanently,
  editEvent,
  eventInputSchema,
  setEventCancelled,
} from "@/lib/events";
import { requireMember } from "@/lib/member";

const bodySchema = z.union([z.object({ cancelled: z.boolean() }), eventInputSchema]);

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireMember("events.manage");
    if (actor instanceof NextResponse) return actor;
    const { id } = await params;

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "Check the event details.";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const updated =
      "cancelled" in parsed.data
        ? await setEventCancelled(actor, id, parsed.data.cancelled)
        : await editEvent(actor, id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "This event no longer exists." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[events]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not update the event." }, { status: 503 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireMember("events.manage");
    if (actor instanceof NextResponse) return actor;
    const { id } = await params;
    const removed = await deleteEventPermanently(actor, id);
    if (!removed) {
      return NextResponse.json({ error: "This event no longer exists." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[events]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not delete the event." }, { status: 503 });
  }
}
