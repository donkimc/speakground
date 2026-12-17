import { canCheckInWithQr, checkInOpen, qrRefreshIn } from "@fluentloop/core";
import {
  checkIn,
  findEvent,
  findMembership,
  listAttendance,
  listRsvps,
  listUserAttendance,
  removeAttendance,
} from "@fluentloop/db";
import QRCode from "qrcode";

import { getDb } from "./db";
import { loadWebEnv } from "./env";
import type { Member } from "./member";
import { createQrTokens } from "./qr-token";

function tokens() {
  return createQrTokens(loadWebEnv().BETTER_AUTH_SECRET);
}

type Result<T = object> = ({ ok: true } & T) | { ok: false; status: number; error: string };

/** The QR image for the host's screen, and when to fetch the next one. */
export async function currentQr(
  member: Member,
  eventId: string,
): Promise<Result<{ image: string; url: string; refreshInMs: number; open: boolean }>> {
  const event = await findEvent(getDb(), member.groupId, eventId);
  if (!event) return { ok: false, status: 404, error: "This event no longer exists." };
  const now = new Date();
  const url = new URL(`/events/${eventId}/check-in`, loadWebEnv().BETTER_AUTH_URL);
  url.searchParams.set("t", tokens().current(eventId, now));
  const image = await QRCode.toDataURL(url.toString(), { margin: 2, width: 320 });
  return {
    ok: true,
    image,
    url: url.toString(),
    refreshInMs: qrRefreshIn(now),
    open: checkInOpen(event, now),
  };
}

/** A member scanned the code. Errors are learner-facing copy. */
export async function checkInWithQr(
  member: Member,
  eventId: string,
  token: string,
): Promise<Result<{ title: string; already: boolean }>> {
  const event = await findEvent(getDb(), member.groupId, eventId);
  if (!event) return { ok: false, status: 404, error: "This event no longer exists." };
  const now = new Date();
  if (!checkInOpen(event, now)) {
    return { ok: false, status: 409, error: "Check-in is not open for this meetup." };
  }
  const membership = await findMembership(getDb(), member.groupId, member.userId);
  if (!membership || !canCheckInWithQr(membership.qrAuthorized)) {
    return {
      ok: false,
      status: 403,
      error: "The host has not turned on QR check-in for you.",
    };
  }
  if (!tokens().verify(eventId, token, now)) {
    return {
      ok: false,
      status: 400,
      error: "This code has expired. Scan the host's screen again.",
    };
  }
  const added = await checkIn(getDb(), { eventId, userId: member.userId, method: "qr" });
  return { ok: true, title: event.title, already: !added };
}

export type AttendanceRow = {
  userId: string;
  name: string;
  present: boolean;
  method: string | null;
};

/** Everyone going or checked in, for the host's attendance list. */
export async function loadAttendance(member: Member, eventId: string) {
  const event = await findEvent(getDb(), member.groupId, eventId);
  if (!event) return null;
  const [rsvps, present] = await Promise.all([
    listRsvps(getDb(), eventId),
    listAttendance(getDb(), eventId),
  ]);
  const name = (row: { displayName: string | null; name: string }) =>
    row.displayName?.trim() || row.name;
  const rows = new Map<string, AttendanceRow>();
  for (const rsvp of rsvps) {
    if (rsvp.status !== "going") continue;
    rows.set(rsvp.userId, { userId: rsvp.userId, name: name(rsvp), present: false, method: null });
  }
  for (const row of present) {
    rows.set(row.userId, {
      userId: row.userId,
      name: name(row),
      present: true,
      method: row.method,
    });
  }
  return { title: event.title, rows: [...rows.values()] };
}

export async function markAttendance(
  member: Member,
  eventId: string,
  userId: string,
  present: boolean,
): Promise<Result> {
  const event = await findEvent(getDb(), member.groupId, eventId);
  if (!event) return { ok: false, status: 404, error: "This event no longer exists." };
  const target = await findMembership(getDb(), member.groupId, userId);
  if (!target || target.status !== "active") {
    return { ok: false, status: 404, error: "That person is not an active member." };
  }
  if (present) await checkIn(getDb(), { eventId, userId, method: "manual" });
  else await removeAttendance(getDb(), eventId, userId);
  return { ok: true };
}

export async function myAttendance(member: Member) {
  return listUserAttendance(getDb(), member.groupId, member.userId);
}
