import { ROLES } from "@fluentloop/core";
import { NextResponse } from "next/server";
import { z } from "zod";

import { changeMember } from "@/lib/host";
import { requireMember } from "@/lib/member";

const bodySchema = z.union([
  z.object({ userId: z.string().min(1).max(80), role: z.enum(ROLES) }),
  z.object({ userId: z.string().min(1).max(80), remove: z.literal(true) }),
]);

export async function POST(request: Request) {
  try {
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Choose a role or remove." }, { status: 400 });
    }

    // Changing roles is for the host; removing members is for hosts and cohosts.
    const actor = await requireMember("role" in parsed.data ? "members.roles" : "members.remove");
    if (actor instanceof NextResponse) return actor;

    const { userId, ...change } = parsed.data;
    const result = await changeMember(actor, userId, change);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[host]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not update this member." }, { status: 503 });
  }
}
