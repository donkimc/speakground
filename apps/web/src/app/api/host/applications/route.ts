import { NextResponse } from "next/server";
import { z } from "zod";

import { decideApplication } from "@/lib/host";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({
  userId: z.string().min(1).max(80),
  decision: z.enum(["approve", "decline"]),
});

export async function POST(request: Request) {
  try {
    const actor = await requireMember("members.review");
    if (actor instanceof NextResponse) return actor;

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Choose approve or decline." }, { status: 400 });
    }

    const done = await decideApplication(actor, parsed.data.userId, parsed.data.decision);
    if (!done) {
      return NextResponse.json(
        { error: "That application was already reviewed." },
        { status: 409 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[host]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not save the decision." }, { status: 503 });
  }
}
