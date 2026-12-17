import type { Locale } from "@fluentloop/core";

/** Preference for the page language. Not the login cookie. */
export const LOCALE_COOKIE = "speakground-locale";

export function localeFromCookie(value: string | undefined): Locale | null {
  return value === "en" || value === "ko" ? value : null;
}
