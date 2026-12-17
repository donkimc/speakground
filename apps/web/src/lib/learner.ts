import { NextResponse } from "next/server";

import { requireMember } from "./member";

/** Study routes: an active group member. */
export async function requireLearner(): Promise<
  { userId: string; showKorean: boolean } | NextResponse
> {
  const member = await requireMember("study.use");
  if (member instanceof NextResponse) return member;
  return { userId: member.userId, showKorean: member.showKorean };
}
