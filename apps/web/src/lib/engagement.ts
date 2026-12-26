import {
  findPost,
  loadEventEngagement,
  loadPostEngagement,
  recordEventVisit,
  recordPostVisit,
  toggleEventLike,
  togglePostLike,
} from "@fluentloop/db";

import { getDb } from "./db";
import { visibleEvent } from "./events";
import type { Member } from "./member";

type Result<T = object> = ({ ok: true } & T) | { ok: false; status: number; error: string };

const empty = { visitCount: 0, likeCount: 0, liked: false };

export async function postEngagement(member: Member, postIds: readonly string[]) {
  return loadPostEngagement(getDb(), member.groupId, postIds, member.userId);
}

export async function eventEngagement(member: Member, eventIds: readonly string[]) {
  return loadEventEngagement(getDb(), member.groupId, eventIds, member.userId);
}

export async function markPostRead(member: Member, postId: string) {
  const post = await findPost(getDb(), member.groupId, postId);
  if (!post) return;
  await recordPostVisit(getDb(), {
    groupId: member.groupId,
    postId,
    userId: member.userId,
  });
}

export async function markEventVisited(member: Member, eventId: string) {
  const event = await visibleEvent(member, eventId);
  if (!event) return;
  await recordEventVisit(getDb(), {
    groupId: member.groupId,
    eventId,
    userId: member.userId,
  });
}

export async function likePost(
  member: Member,
  postId: string,
): Promise<Result<{ liked: boolean; likeCount: number; visitCount: number }>> {
  const post = await findPost(getDb(), member.groupId, postId);
  if (!post) return { ok: false, status: 404, error: "This post no longer exists." };
  await togglePostLike(getDb(), {
    groupId: member.groupId,
    postId,
    userId: member.userId,
  });
  const counts = (await postEngagement(member, [postId])).get(postId) ?? empty;
  return { ok: true, ...counts };
}

export async function likeEvent(
  member: Member,
  eventId: string,
): Promise<Result<{ liked: boolean; likeCount: number; visitCount: number }>> {
  const event = await visibleEvent(member, eventId);
  if (!event) return { ok: false, status: 404, error: "This meetup is not available." };
  await toggleEventLike(getDb(), {
    groupId: member.groupId,
    eventId,
    userId: member.userId,
  });
  const counts = (await eventEngagement(member, [eventId])).get(eventId) ?? empty;
  return { ok: true, ...counts };
}
