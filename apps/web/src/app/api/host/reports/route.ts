import { NextResponse } from "next/server";
import { z } from "zod";

import { handleReport } from "@/lib/host";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({
  targetKind: z.enum(["message", "post", "comment", "photo"]),
  targetId: z.string().min(1).max(80),
  action: z.enum(["dismiss", "remove"]),
});

export async function POST(request: Request) {
  try {
    const actor = await requireMember("chat.moderate");
    if (actor instanceof NextResponse) return actor;

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Choose dismiss or remove." }, { status: 400 });
    }

    const { targetKind, targetId, action } = parsed.data;
    const done = await handleReport(actor, targetKind, targetId, action);
    if (!done) return NextResponse.json({ error: "That is already gone." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[host]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not update the report." }, { status: 503 });
  }
}
