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

  it("reads a pipe table as a chart", () => {
    const blocks = parseHandout(`| Idiom | Meaning |
|---|---|
| see the writing on the wall | to notice signs |
| **snowball** | to grow faster |`);
    expect(blocks).toHaveLength(1);
    const table = blocks[0];
    if (table?.type !== "table") throw new Error("expected a table");
    expect(table.headers.map((cell) => cell[0])).toEqual([
      { type: "text", text: "Idiom" },
      { type: "text", text: "Meaning" },
    ]);
    expect(table.rows).toHaveLength(2);
    expect(table.rows[1]?.[0]).toEqual([{ type: "strong", text: "snowball" }]);
  });

  it("reads a chart that was saved on one line", () => {
    const blocks = parseHandout(
      "| Right | Wrong | |---|---| | Money grew | No project | | Trend held | Dates slipped |",
    );
    const table = blocks[0];
    if (table?.type !== "table") throw new Error("expected a table");
    expect(table.headers.map((cell) => cell.map((part) => part.text).join(""))).toEqual([
      "Right",
      "Wrong",
    ]);
    expect(table.rows).toHaveLength(2);
    expect(table.rows[0]?.map((cell) => cell.map((part) => part.text).join(""))).toEqual([
      "Money grew",
      "No project",
    ]);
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
