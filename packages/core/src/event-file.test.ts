import { describe, expect, it } from "vitest";

import { eventFileKind } from "./event-file";

describe("eventFileKind", () => {
  it("keeps a pdf name and rejects a web page", () => {
    expect(eventFileKind("Week 1 slides.pdf")).toEqual({
      name: "Week 1 slides.pdf",
      contentType: "application/pdf",
    });
    expect(eventFileKind("../notes.html")).toBeNull();
    expect(eventFileKind("outline.md")).toBeNull();
  });
});
