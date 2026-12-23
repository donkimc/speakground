import { NextResponse } from "next/server";

import { requireMember } from "@/lib/member";
import { photoStream, removePhoto } from "@/lib/photos";

type Context = { params: Promise<{ id: string }> };

/** The image itself. `?size=thumb` for the grid. Private to group members. */
export async function GET(request: Request, { params }: Context) {
  try {
    const member = await requireMember();
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const paramsUrl = new URL(request.url).searchParams;
    const size = paramsUrl.get("size") === "thumb" ? "thumb" : "full";
    const download = paramsUrl.get("download") === "1";
    const stream = await photoStream(member, id, size);
    if (!stream) return NextResponse.json({ error: "Photo not found." }, { status: 404 });
    return new Response(stream, {
      headers: {
        "Content-Type": "image/jpeg",
        // Photos never change; a new upload gets a new id.
        "Cache-Control": "private, max-age=604800, immutable",
        "Content-Disposition": download ? `attachment; filename="speakground-${id}.jpg"` : "inline",
      },
    });
  } catch (error) {
    console.error("[photos]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not load the photo." }, { status: 503 });
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const member = await requireMember("photos.upload");
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const result = await removePhoto(member, id);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[photos]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not delete the photo." }, { status: 503 });
  }
}
