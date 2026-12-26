import type { Role } from "./membership";

/** Only the group host can open another member's activity details. */
export function canSeeMemberActivity(role: Role): boolean {
  return role === "host";
}
