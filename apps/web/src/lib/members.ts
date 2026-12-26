import { canSeeMemberActivity, formatChatTime, type LevelBand } from "@fluentloop/core";
import {
  countUserGoingEvents,
  findMembership,
  listCompletedPlacements,
  listCompletedPractice,
  listDirectChats,
  listMembers,
  listUserAiTalkProgress,
  listUserQuizProgress,
  listUserTalkSessions,
  loadUserLoginStats,
  user,
} from "@fluentloop/db";
import { eq } from "drizzle-orm";

import { getDb } from "./db";
import { readMemberLevel } from "./level";
import type { Member } from "./member";

export type MemberChatState = "none" | "pending-out" | "pending-in" | "accepted";

export type MemberListItem = {
  userId: string;
  name: string;
  chat: MemberChatState;
  roomId: string | null;
};

export type MemberActivity = {
  userId: string;
  name: string;
  englishLevel: LevelBand;
  eventsParticipated: number;
  studyCount: number;
  loginCount: number;
  lastLogin: string | null;
  signedIn: string;
  signIns: string[];
  chat: MemberChatState;
  roomId: string | null;
};

function displayName(person: { displayName: string | null; name: string }) {
  return person.displayName?.trim() || person.name;
}

function chatState(
  memberId: string,
  otherId: string,
  chats: {
    userLow: string;
    userHigh: string;
    requesterId: string;
    status: string;
    roomId: string;
  }[],
): { chat: MemberChatState; roomId: string | null } {
  const chat = chats.find(
    (row) =>
      (row.userLow === memberId && row.userHigh === otherId) ||
      (row.userHigh === memberId && row.userLow === otherId),
  );
  if (!chat || chat.status === "declined") return { chat: "none", roomId: null };
  if (chat.status === "accepted") return { chat: "accepted", roomId: chat.roomId };
  return {
    chat: chat.requesterId === memberId ? "pending-out" : "pending-in",
    roomId: null,
  };
}

/** Active members except the viewer, with the private-chat state for each. */
export async function loadMemberDirectory(member: Member): Promise<{
  members: MemberListItem[];
  requests: { userId: string; name: string; incoming: boolean }[];
  admin: boolean;
  hostChat: boolean;
}> {
  const [people, chats] = await Promise.all([
    listMembers(getDb(), member.groupId, ["active"]),
    listDirectChats(getDb(), member.groupId, member.userId),
  ]);
  const names = new Map(people.map((person) => [person.userId, displayName(person)]));
  const admin = canSeeMemberActivity(member.role);
  const members = people
    .map((person) => {
      const state =
        person.userId === member.userId
          ? { chat: "none" as const, roomId: null }
          : chatState(member.userId, person.userId, chats);
      return {
        userId: person.userId,
        name: names.get(person.userId) ?? "Member",
        chat: state.chat,
        roomId: state.roomId,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  return {
    members,
    requests: chats
      .filter((chat) => chat.status === "pending")
      .map((chat) => {
        const userId = chat.userLow === member.userId ? chat.userHigh : chat.userLow;
        return {
          userId,
          name: names.get(userId) ?? "Member",
          incoming: chat.requesterId !== member.userId,
        };
      }),
    admin,
    hostChat: member.role === "host",
  };
}

/** Host-only activity for one active member of this group. */
export async function loadMemberActivity(
  viewer: Member,
  userId: string,
): Promise<MemberActivity | null> {
  if (!canSeeMemberActivity(viewer.role)) return null;
  const membership = await findMembership(getDb(), viewer.groupId, userId);
  if (!membership || membership.status !== "active") return null;
  const db = getDb();
  const [profile, chats, going, practice, quizzes, talks, voice, placements, logins, level] =
    await Promise.all([
      db
        .select({
          displayName: user.displayName,
          name: user.name,
          createdAt: user.createdAt,
        })
        .from(user)
        .where(eq(user.id, userId))
        .limit(1)
        .then((rows) => rows[0]),
      listDirectChats(db, viewer.groupId, viewer.userId),
      countUserGoingEvents(db, viewer.groupId, userId),
      listCompletedPractice(db, userId),
      listUserQuizProgress(db, viewer.groupId, userId),
      listUserAiTalkProgress(db, viewer.groupId, userId),
      listUserTalkSessions(db, viewer.groupId, userId),
      listCompletedPlacements(db, userId),
      loadUserLoginStats(db, userId),
      readMemberLevel(userId),
    ]);
  if (!profile) return null;
  const now = new Date();
  const talkEvents = new Set(talks.map((row) => row.eventId));
  const state =
    userId === viewer.userId
      ? { chat: "none" as const, roomId: null }
      : chatState(viewer.userId, userId, chats);
  return {
    userId,
    name: displayName(profile),
    englishLevel: level,
    eventsParticipated: going,
    studyCount:
      practice.length + quizzes.length + talkEvents.size + voice.length + placements.length,
    loginCount: logins.loginCount,
    lastLogin: logins.lastLogin ? formatChatTime(logins.lastLogin, now) : null,
    signedIn: formatChatTime(profile.createdAt, now),
    signIns: logins.signIns.map((when) => formatChatTime(when, now)),
    chat: state.chat,
    roomId: state.roomId,
  };
}
