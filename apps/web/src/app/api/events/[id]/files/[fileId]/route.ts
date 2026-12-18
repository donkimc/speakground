import { NextResponse } from "next/server";

import { eventFileStream, fileDownloadName } from "@/lib/event-files";
import { requireMember } from "@/lib/member";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; fileId: string }> },
) {
  try {
    const member = await requireMember();
    if (member instanceof NextResponse) return member;
    const { id, fileId } = await params;
    const file = await eventFileStream(member, id, fileId);
    if (!file) return NextResponse.json({ error: "That file is gone." }, { status: 404 });
    return new NextResponse(file.body, {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": fileDownloadName(file.name),
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[events]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not download that file." }, { status: 503 });
  }
}
