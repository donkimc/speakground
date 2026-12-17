export const SITE_NAME = "SpeakGround";
export const SITE_DESCRIPTION = "A private English meetup. Events, chat, and study in one place.";

/** Absolute site URL for share previews. Production falls back to the public domain. */
export function siteUrl(): URL {
  const configured = process.env.BETTER_AUTH_URL;
  if (configured) {
    try {
      return new URL(configured);
    } catch {
      // An unusable auth URL should not break the share tags.
    }
  }
  return new URL("https://speakground.club");
}
