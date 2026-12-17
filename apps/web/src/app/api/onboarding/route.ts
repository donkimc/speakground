import { cleanNickname, initialStatus, isProfileFruit, type JoinMode } from "@fluentloop/core";
import { createMembership, findMembershipForUser, user } from "@fluentloop/db";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";

import { getDb } from "@/lib/db";
import { groupForNewMember } from "@/lib/groups";
import { getSession } from "@/lib/session";

const bodySchema = z.object({
  displayName: z.string(),
  profileFruit: z.string().refine(isProfileFruit, "Choose a profile picture."),
  emailPrivate: z.boolean().default(false),
  emailInvites: z.boolean().default(false),
  emailGroup: z.boolean().default(false),
  consent: z.boolean().refine((value) => value, {
    message: "Consent is required to continue.",
  }),
  showKorean: z.boolean().default(true),
  leaderboardOptIn: z.boolean().default(false),
  answers: z.record(z.string().max(80), z.string().max(2000)).default({}),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Invalid input.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const nickname = cleanNickname(parsed.data.displayName);
  if (!nickname.ok) {
    return NextResponse.json({ error: nickname.error }, { status: 400 });
  }
  const { profileFruit, emailPrivate, emailInvites, emailGroup, showKorean, leaderboardOptIn } =
    parsed.data;
  const displayName = nickname.nickname;
  const db = getDb();

  const existing = await findMembershipForUser(db, session.user.id);
  let status = existing?.status;
  let groupId: string | null = null;
  if (!existing) {
    const inviteCode = (session.user as { inviteCodeUsed?: string | null }).inviteCodeUsed ?? null;
    const group = await groupForNewMember(inviteCode);
    if (!group) {
      return NextResponse.json({ error: "This group is not set up yet." }, { status: 503 });
    }
    const joinMode: JoinMode = group.joinMode === "approval" ? "approval" : "invite";
    groupId = group.id;
    status = initialStatus(joinMode);
  }

  await db
    .update(user)
    .set({
      displayName,
      profileFruit,
      emailPrivate,
      emailInvites,
      emailGroup,
      showKorean,
      leaderboardOptIn,
      consentedAt: new Date(),
      name: displayName,
      updatedAt: new Date(),
    })
    .where(eq(user.id, session.user.id));

  if (groupId && status) {
    await createMembership(db, { groupId, userId: session.user.id, status, joinAnswers: [] });
  }

  return NextResponse.json({ ok: true, status });
}
