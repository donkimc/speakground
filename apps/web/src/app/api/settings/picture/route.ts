import { NextResponse } from "next/server";

import { requireMember } from "@/lib/member";
import { saveCustomPicture } from "@/lib/profile-picture";

export async function POST(request: Request) {
  const member = await requireMember();
  if (member instanceof NextResponse) return member;
  const form = await request.formData().catch(() => null);
  const file = form?.get("photo");
  if (!(file instanceof Blob)) {
    return NextResponse.json({ error: "Choose a picture." }, { status: 400 });
  }
  const result = await saveCustomPicture(member, new Uint8Array(await file.arrayBuffer()));
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
