/** The login-cookie choice lives in local storage, not in a tracking cookie. */
export const COOKIE_CHOICE_KEY = "speakground-cookie-choice";
export const COOKIE_CHOICE_EVENT = "speakground-cookie-choice";

export type CookieChoice = "accepted" | "refused";

export function readCookieChoice(): CookieChoice | null {
  try {
    const value = localStorage.getItem(COOKIE_CHOICE_KEY);
    return value === "accepted" || value === "refused" ? value : null;
  } catch {
    return null;
  }
}

export function writeCookieChoice(choice: CookieChoice) {
  localStorage.setItem(COOKIE_CHOICE_KEY, choice);
  window.dispatchEvent(new Event(COOKIE_CHOICE_EVENT));
}
