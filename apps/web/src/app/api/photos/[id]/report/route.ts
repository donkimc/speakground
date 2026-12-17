import { NextResponse } from "next/server";

import { requireMember } from "@/lib/member";
import { reportPhoto } from "@/lib/photos";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireMember("photos.upload");
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const result = await reportPhoto(member, id);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[photos]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not report the photo." }, { status: 503 });
  }
}
