import { describe, expect, it, vi } from "vitest";

import { fillMissingPractice, type FillPracticeDeps } from "./fill-practice";

// 03:00 on 29 December in Korea.
const now = new Date("2026-12-28T18:00:00Z");

function deps(existing: string[]) {
  const generate = vi.fn<FillPracticeDeps["generate"]>(async () => ({
    items: [],
    writing: { prompt: "Write about your weekend.", promptKo: "주말에 대해 쓰세요." },
    model: "test",
  }));
  const save = vi.fn<FillPracticeDeps["save"]>(async () => true);
  return {
    existingLevels: vi.fn(async () => existing),
    generate,
    save,
  };
}

describe("fillMissingPractice", () => {
  it("generates only today's missing levels", async () => {
    const d = deps(["B1", "B1+", "B2"]);
    const result = await fillMissingPractice(now, d);
    expect(d.existingLevels).toHaveBeenCalledWith("2026-12-29");
    expect(result.created).toEqual(["A2", "C1"]);
    expect(result.skipped).toEqual(["B1", "B1+", "B2"]);
    expect(d.generate).toHaveBeenCalledTimes(2);
    expect(d.save).toHaveBeenCalledWith(
      expect.objectContaining({
        level: "A2",
        practiceDate: "2026-12-29",
        promptId: "practice-set@2",
      }),
    );
  });

  it("does nothing when every level is ready", async () => {
    const d = deps(["A2", "B1", "B1+", "B2", "C1"]);
    const result = await fillMissingPractice(now, d);
    expect(result.created).toEqual([]);
    expect(d.generate).not.toHaveBeenCalled();
  });

  it("keeps going after one level fails and respects a set saved meanwhile", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const base = deps(["B1+", "B2", "C1"]);
    base.generate.mockRejectedValueOnce(new Error("nope"));
    base.save.mockResolvedValueOnce(false);
    const result = await fillMissingPractice(now, base);
    log.mockRestore();
    expect(result.failed).toEqual(["A2"]);
    expect(result.created).toEqual([]);
    expect(result.skipped).toContain("B1");
  });
});
