import { EVENT_FILE_MAX_COUNT } from "@fluentloop/core";
import { NextResponse } from "next/server";

import { uploadEventFile } from "@/lib/event-files";
import { requireMember } from "@/lib/member";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireMember("events.manage");
    if (member instanceof NextResponse) return member;
    const form = await request.formData().catch(() => null);
    const files = form?.getAll("file").slice(0, EVENT_FILE_MAX_COUNT) ?? [];
    if (files.length === 0) {
      return NextResponse.json({ error: "Choose a file." }, { status: 400 });
    }
    const { id } = await params;
    for (const file of files) {
      const result = await uploadEventFile(member, id, file);
      if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[events]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not upload that file." }, { status: 503 });
  }
}
