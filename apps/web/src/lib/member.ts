import { type Action, can, type MemberStatus, type Role } from "@fluentloop/core";
import { findMembershipForUser } from "@fluentloop/db";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";

import { getDb } from "./db";
import { getSession } from "./session";

export type Member = {
  userId: string;
  displayName: string;
  showKorean: boolean;
  groupId: string;
  groupName: string;
  role: Role;
};

type Gate =
  | { ok: true; member: Member }
  | { ok: false; reason: "signed-out" | "onboarding" | "not-member" | "forbidden" };

/** Signed in, onboarded, an active member of a group, and allowed to do `action`. */
async function checkMember(action: Action): Promise<Gate> {
  const session = await getSession();
  if (!session) return { ok: false, reason: "signed-out" };
  const profile = session.user as {
    consentedAt?: Date | string | null;
    displayName?: string | null;
    showKorean?: boolean;
  };
  if (!profile.consentedAt) return { ok: false, reason: "onboarding" };

  const membership = await findMembershipForUser(getDb(), session.user.id);
  if (!membership) return { ok: false, reason: "onboarding" };
  if (membership.status !== "active") return { ok: false, reason: "not-member" };

  const role = membership.role as Role;
  if (!can(role, membership.status as MemberStatus, action)) {
    return { ok: false, reason: "forbidden" };
  }
  return {
    ok: true,
    member: {
      userId: session.user.id,
      displayName: profile.displayName?.trim() || session.user.name,
      showKorean: profile.showKorean !== false,
      groupId: membership.groupId,
      groupName: membership.groupName,
      role,
    },
  };
}

const API_ERROR = {
  "signed-out": { status: 401, error: "Sign in required." },
  onboarding: { status: 403, error: "Finish setup first." },
  "not-member": { status: 403, error: "Your membership is not active." },
  forbidden: { status: 403, error: "Only hosts can do that." },
} as const;

/** For API routes. Returns a JSON error response when the gate fails. */
export async function requireMember(action: Action = "group.view"): Promise<Member | NextResponse> {
  const gate = await checkMember(action);
  if (gate.ok) return gate.member;
  const { status, error } = API_ERROR[gate.reason];
  return NextResponse.json({ error }, { status });
}

const PAGE_REDIRECT = {
  "signed-out": "/join",
  onboarding: "/onboarding",
  "not-member": "/pending",
  forbidden: "/",
} as const;

/** For pages. Redirects to the step the person still needs. */
export async function memberOrRedirect(action: Action = "group.view"): Promise<Member> {
  const gate = await checkMember(action);
  if (!gate.ok) redirect(PAGE_REDIRECT[gate.reason]);
  return gate.member;
}
