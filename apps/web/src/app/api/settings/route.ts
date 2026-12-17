import { cleanNickname, isLevelBand, isProfileFruit } from "@fluentloop/core";
import { user } from "@fluentloop/db";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";

import { getDb } from "@/lib/db";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({
  displayName: z.string(),
  profileFruit: z.string().refine(isProfileFruit, "Choose a profile picture."),
  useFruit: z.boolean(),
  emailPrivate: z.boolean(),
  emailInvites: z.boolean(),
  emailGroup: z.boolean(),
  englishLevel: z.string().refine(isLevelBand, "Choose an English level."),
});

export async function POST(request: Request) {
  const member = await requireMember();
  if (member instanceof NextResponse) return member;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Check the profile fields." }, { status: 400 });
  }
  const nickname = cleanNickname(parsed.data.displayName);
  if (!nickname.ok) return NextResponse.json({ error: nickname.error }, { status: 400 });

  await getDb()
    .update(user)
    .set({
      displayName: nickname.nickname,
      name: nickname.nickname,
      ...(parsed.data.useFruit ? { profileFruit: parsed.data.profileFruit, image: null } : {}),
      emailPrivate: parsed.data.emailPrivate,
      emailInvites: parsed.data.emailInvites,
      emailGroup: parsed.data.emailGroup,
      englishLevel: parsed.data.englishLevel,
      updatedAt: new Date(),
    })
    .where(eq(user.id, member.userId));

  return NextResponse.json({ ok: true });
}
