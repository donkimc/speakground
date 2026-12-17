import { describe, expect, it } from "vitest";

import { localeFromLanguageTags } from "./locale";

describe("localeFromLanguageTags", () => {
  it("uses Korean when the browser asks for Korean", () => {
    expect(localeFromLanguageTags(["ko-KR", "en"])).toBe("ko");
    expect(localeFromLanguageTags(["ko"])).toBe("ko");
  });

  it("uses English for every other browser", () => {
    expect(localeFromLanguageTags(["en-US"])).toBe("en");
    expect(localeFromLanguageTags(["ja", "en"])).toBe("en");
    expect(localeFromLanguageTags([])).toBe("en");
  });
});
