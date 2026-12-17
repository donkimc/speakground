import { describe, expect, it } from "vitest";

import { handoutProblem, parseHandout, parseInlines } from "./handout";

describe("parseHandout", () => {
  it("reads a Notion-style page", () => {
    const blocks = parseHandout(`# Cafe talk

Order a drink and ask one question.

## Phrases

- [x] Can I get this to go?
- [ ] What do you recommend?

> Ask for the size.

\`\`\`
A small latte, please.
\`\`\`

See [the menu](https://example.com/menu).
`);
    expect(blocks.map((block) => block.type)).toEqual([
      "heading",
      "paragraph",
      "heading",
      "list",
      "quote",
      "code",
      "paragraph",
    ]);
    const list = blocks[3];
    if (list?.type !== "list") throw new Error("expected a list");
    expect(list.items.map((item) => item.checked)).toEqual([true, false]);
  });

  it("keeps unsafe links as text", () => {
    const inlines = parseInlines("[click](javascript:alert(1)) and **bold**");
    expect(inlines).toEqual([
      { type: "text", text: "[click](javascript:alert(1)) and " },
      { type: "strong", text: "bold" },
    ]);
  });
});

describe("handoutProblem", () => {
  it("rejects a binary file and an oversized page", () => {
    expect(handoutProblem("hello\u0000")).toBe("binary");
    expect(handoutProblem("x".repeat(80_001))).toBe("long");
    expect(handoutProblem("# Notes")).toBeNull();
  });
});
