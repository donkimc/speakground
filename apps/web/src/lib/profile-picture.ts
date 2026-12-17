import { stripJpegMetadata } from "@fluentloop/core";
import { findMembership, user } from "@fluentloop/db";
import { eq } from "drizzle-orm";

import { getDb } from "./db";
import type { Member } from "./member";
import { getStorage } from "./storage";

const MAX_BYTES = 1024 * 1024;

export function profileKey(userId: string): string {
  return `profiles/${userId}.jpg`;
}

/** Store a custom picture and clear the fruit choice. */
export async function saveCustomPicture(
  member: Member,
  bytes: Uint8Array,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const storage = getStorage();
  if (!storage) {
    return { ok: false, status: 503, error: "Picture upload is not set up yet." };
  }
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) {
    return { ok: false, status: 400, error: "Choose a smaller picture." };
  }
  const cleaned = stripJpegMetadata(bytes);
  if (!cleaned) {
    return { ok: false, status: 400, error: "Choose a JPEG, PNG, or HEIC picture." };
  }
  const key = profileKey(member.userId);
  await storage.put(key, cleaned, "image/jpeg");
  await getDb()
    .update(user)
    .set({ image: key, profileFruit: null, updatedAt: new Date() })
    .where(eq(user.id, member.userId));
  return { ok: true };
}

/** The custom picture, only for members of the same group. */
export async function profilePictureStream(
  viewer: Member,
  userId: string,
): Promise<ReadableStream<Uint8Array> | null> {
  const storage = getStorage();
  if (!storage) return null;
  const membership = await findMembership(getDb(), viewer.groupId, userId);
  if (!membership || membership.status !== "active") return null;
  const rows = await getDb()
    .select({ image: user.image })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  const key = rows[0]?.image;
  if (key !== profileKey(userId)) return null;
  return storage.get(key);
}
