import { NextResponse } from "next/server";

import { requireMember } from "@/lib/member";
import { profilePictureStream } from "@/lib/profile-picture";

type Context = { params: Promise<{ userId: string }> };

/** A member's custom picture. Fruit pictures are drawn in the page, not stored here. */
export async function GET(_request: Request, { params }: Context) {
  const member = await requireMember();
  if (member instanceof NextResponse) return member;
  const { userId } = await params;
  const stream = await profilePictureStream(member, userId);
  if (!stream) return NextResponse.json({ error: "No custom picture." }, { status: 404 });
  return new Response(stream, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=60",
      "Content-Disposition": "inline",
    },
  });
}
