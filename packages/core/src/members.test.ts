import { describe, expect, it } from "vitest";

import { canSeeMemberActivity } from "./members";

describe("canSeeMemberActivity", () => {
  it("lets only the host open member activity", () => {
    expect(canSeeMemberActivity("host")).toBe(true);
    expect(canSeeMemberActivity("cohost")).toBe(false);
    expect(canSeeMemberActivity("member")).toBe(false);
  });
});
