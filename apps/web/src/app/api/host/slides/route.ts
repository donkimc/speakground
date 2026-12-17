import { NextResponse } from "next/server";
import { z } from "zod";

import { removeHomepageSlide } from "@/lib/home-slides";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({
  id: z.string().trim().min(1).max(200),
});

export async function POST(request: Request) {
  try {
    const actor = await requireMember("photos.moderate");
    if (actor instanceof NextResponse) return actor;

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Choose a homepage photo." }, { status: 400 });
    }

    const removed = await removeHomepageSlide(actor.groupId, parsed.data.id);
    if (!removed) {
      return NextResponse.json(
        { error: "That photo is already off the homepage." },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[home-slides]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not update the homepage photos." }, { status: 503 });
  }
}
