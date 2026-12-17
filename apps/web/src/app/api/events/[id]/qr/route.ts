import { NextResponse } from "next/server";

import { currentQr } from "@/lib/attendance";
import { requireMember } from "@/lib/member";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireMember("events.manage");
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const result = await currentQr(member, id);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    const { image, url, refreshInMs, open } = result;
    return NextResponse.json(
      { image, url, refreshInMs, open },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[attendance]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not make the check-in code." }, { status: 503 });
  }
}
