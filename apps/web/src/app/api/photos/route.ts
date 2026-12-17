import { NextResponse } from "next/server";

import { requireMember } from "@/lib/member";
import { uploadPhoto } from "@/lib/photos";

/** Multipart upload: `photo` and `thumb` (JPEG), `width`, `height`, optional `eventId` and `caption`. */
export async function POST(request: Request) {
  try {
    const member = await requireMember("photos.upload");
    if (member instanceof NextResponse) return member;
    const form = await request.formData().catch(() => null);
    if (!form) return NextResponse.json({ error: "Choose a photo." }, { status: 400 });
    const result = await uploadPhoto(member, form);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ id: result.id });
  } catch (error) {
    console.error("[photos]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not upload the photo." }, { status: 503 });
  }
}
