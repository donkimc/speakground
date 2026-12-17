import { cookies, headers } from "next/headers";

import { localeFromHeader } from "./copy";
import { LOCALE_COOKIE, localeFromCookie } from "./locale-cookie";

/** The language switch wins. Otherwise the browser language is used. */
export async function currentLocale() {
  const stored = localeFromCookie((await cookies()).get(LOCALE_COOKIE)?.value);
  if (stored) return stored;
  return localeFromHeader((await headers()).get("accept-language"));
}
