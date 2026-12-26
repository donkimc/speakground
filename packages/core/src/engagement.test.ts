import { describe, expect, it } from "vitest";

import { formatLikeCount, formatVisitCount } from "./engagement";

describe("engagement labels", () => {
  it("counts unique post reads and event visits", () => {
    expect(formatVisitCount(0, "post")).toBe("0 reads");
    expect(formatVisitCount(1, "post")).toBe("1 read");
    expect(formatVisitCount(4, "post")).toBe("4 reads");
    expect(formatVisitCount(1, "event")).toBe("1 visit");
    expect(formatVisitCount(2, "event")).toBe("2 visits");
  });

  it("counts likes", () => {
    expect(formatLikeCount(0)).toBe("0 likes");
    expect(formatLikeCount(1)).toBe("1 like");
    expect(formatLikeCount(3)).toBe("3 likes");
  });
});
