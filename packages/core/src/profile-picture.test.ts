import { describe, expect, it } from "vitest";

import { isProfileFruit } from "./profile-picture";

describe("isProfileFruit", () => {
  it("accepts the prepared list", () => {
    expect(isProfileFruit("blueberry")).toBe(true);
    expect(isProfileFruit("peach")).toBe(true);
    expect(isProfileFruit("star")).toBe(true);
    expect(isProfileFruit("gem")).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isProfileFruit("owl")).toBe(false);
    expect(isProfileFruit("")).toBe(false);
  });
});
