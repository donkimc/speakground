/** Mail SpeakGround may send after a member opts in. */
export type EmailNoticeKind = "private" | "invitation" | "group";

export type EmailNoticePrefs = Record<EmailNoticeKind, boolean>;

/** No mail until they opt in. They can still join with every switch off. */
export const EMAIL_NOTICES_OFF: EmailNoticePrefs = {
  private: false,
  invitation: false,
  group: false,
};

/** How long after the last visit counts as away. */
export const AWAY_AFTER_MS = 15 * 60 * 1000;

/**
 * Send only when that kind of mail is allowed and the member has been away.
 * A missing last-seen time counts as away.
 */
export function shouldSendEmail(
  prefs: EmailNoticePrefs,
  kind: EmailNoticeKind,
  lastSeenAt: Date | null,
  now: Date,
): boolean {
  if (!prefs[kind]) return false;
  if (!lastSeenAt) return true;
  return now.getTime() - lastSeenAt.getTime() >= AWAY_AFTER_MS;
}
