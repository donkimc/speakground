/** UI language. Korean when the browser asks for it; English for everything else. */
export type Locale = "en" | "ko";

/** First matching language tag wins. `ko-KR` is Korean. `ja` and empty lists are English. */
export function localeFromLanguageTags(tags: readonly string[]): Locale {
  for (const tag of tags) {
    const base = tag.trim().toLowerCase().split("-")[0];
    if (base === "ko") return "ko";
  }
  return "en";
}
