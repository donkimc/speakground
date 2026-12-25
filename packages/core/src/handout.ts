/** Uploaded Markdown handout. Long enough for a Notion export, short enough to store. */
export const HANDOUT_MAX = 80_000;

export type HandoutInline =
  | { type: "text"; text: string }
  | { type: "strong"; text: string }
  | { type: "em"; text: string }
  | { type: "code"; text: string }
  | { type: "link"; text: string; href: string };

export type HandoutBlock =
  | { type: "heading"; level: 1 | 2 | 3; inlines: HandoutInline[] }
  | { type: "paragraph"; inlines: HandoutInline[] }
  | {
      type: "list";
      ordered: boolean;
      items: { checked: boolean | null; inlines: HandoutInline[] }[];
    }
  | { type: "quote"; inlines: HandoutInline[] }
  | { type: "code"; text: string }
  | { type: "rule" }
  | {
      type: "table";
      align: ("left" | "center" | "right")[];
      headers: HandoutInline[][];
      rows: HandoutInline[][][];
    };

/** Controls other than tab, newline, and carriage return. Those mean the file is not text. */
function hasBinaryControl(text: string): boolean {
  for (const char of text) {
    const code = char.charCodeAt(0);
    if (code <= 0x08 || code === 0x0b || code === 0x0c || (code >= 0x0e && code <= 0x1f))
      return true;
  }
  return false;
}

/** Why a handout cannot be saved. Null means it can. */
export function handoutProblem(text: string): "long" | "binary" | null {
  if (text.length > HANDOUT_MAX) return "long";
  if (hasBinaryControl(text)) return "binary";
  return null;
}

export function normalizeHandout(text: string): string {
  return text.replaceAll("\u0000", "").replaceAll("\r\n", "\n").trim();
}

function safeHref(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Inline marks. Raw HTML stays as text so a handout cannot inject markup. */
export function parseInlines(source: string): HandoutInline[] {
  const inlines: HandoutInline[] = [];
  const pattern = /(`[^`\n]+`)|(\*\*[^*]+\*\*)|(\*[^*\n]+\*)|(\[[^\]]+\]\([^)\s]+\))/g;
  let cursor = 0;
  for (const match of source.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > cursor) inlines.push({ type: "text", text: source.slice(cursor, index) });
    const token = match[0];
    if (token.startsWith("`")) inlines.push({ type: "code", text: token.slice(1, -1) });
    else if (token.startsWith("**")) inlines.push({ type: "strong", text: token.slice(2, -2) });
    else if (token.startsWith("*")) inlines.push({ type: "em", text: token.slice(1, -1) });
    else {
      const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
      const href = link ? safeHref(link[2] ?? "") : null;
      if (link && href) inlines.push({ type: "link", text: link[1] ?? "", href });
      else inlines.push({ type: "text", text: token });
    }
    cursor = index + token.length;
  }
  if (cursor < source.length) inlines.push({ type: "text", text: source.slice(cursor) });
  const merged: HandoutInline[] = [];
  for (const item of inlines) {
    const previous = merged.at(-1);
    if (item.type === "text" && previous?.type === "text") previous.text += item.text;
    else if (item.type !== "text" || item.text.length > 0) merged.push({ ...item });
    // Copy text nodes so a later merge does not mutate a shared object.
  }
  return merged;
}

function splitTableRow(line: string): string[] | null {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return null;
  const inner = trimmed.replace(/^\|/, "").replace(/\|$/, "");
  const cells = inner.split("|").map((cell) => cell.trim());
  return cells.length > 0 ? cells : null;
}

function tableAlign(cell: string): "left" | "center" | "right" | null {
  if (!/^:?-{3,}:?$/.test(cell)) return null;
  if (cell.startsWith(":") && cell.endsWith(":")) return "center";
  if (cell.endsWith(":")) return "right";
  return "left";
}

function tableSeparator(line: string): ("left" | "center" | "right")[] | null {
  const cells = splitTableRow(line);
  if (!cells || cells.length === 0) return null;
  const align = cells.map(tableAlign);
  return align.every((value) => value !== null) ? align : null;
}

function isTableStart(lines: string[], index: number): boolean {
  return (
    splitTableRow(lines[index] ?? "") !== null && tableSeparator(lines[index + 1] ?? "") !== null
  );
}

function listItem(
  line: string,
): { ordered: boolean; checked: boolean | null; text: string } | null {
  const task = /^[-*] \[([ xX])\]\s+(.*)$/.exec(line);
  if (task) return { ordered: false, checked: task[1] !== " ", text: task[2] ?? "" };
  const bullet = /^[-*]\s+(.*)$/.exec(line);
  if (bullet) return { ordered: false, checked: null, text: bullet[1] ?? "" };
  const numbered = /^\d+\.\s+(.*)$/.exec(line);
  if (numbered) return { ordered: true, checked: null, text: numbered[1] ?? "" };
  return null;
}

/** Turn a one-line `| a | b | |---|---| | c | d |` chart into separate rows. */
function expandInlineTables(markdown: string): string {
  return markdown
    .replace(/\s+\|(?=\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|)/g, "\n|")
    .replace(/((?:\|?\s*:?-{3,}:?\s*)+\|)\s+(?=\|)/g, "$1\n")
    .replace(/\| \| /g, "|\n| ");
}

/** A small Markdown document: headings, lists, quotes, code, links, and tables. */
export function parseHandout(markdown: string): HandoutBlock[] {
  const lines = expandInlineTables(normalizeHandout(markdown)).split("\n");
  const blocks: HandoutBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index] ?? "";
    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (line.startsWith("```")) {
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !(lines[index] ?? "").startsWith("```")) {
        code.push(lines[index] ?? "");
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push({ type: "code", text: code.join("\n") });
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      blocks.push({ type: "rule" });
      index += 1;
      continue;
    }

    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      const marks = heading[1] ?? "#";
      const level = marks.length as 1 | 2 | 3;
      blocks.push({ type: "heading", level, inlines: parseInlines(heading[2] ?? "") });
      index += 1;
      continue;
    }

    if (line.startsWith(">")) {
      const quote: string[] = [];
      while (index < lines.length && (lines[index] ?? "").startsWith(">")) {
        quote.push((lines[index] ?? "").replace(/^>\s?/, ""));
        index += 1;
      }
      blocks.push({ type: "quote", inlines: parseInlines(quote.join(" ")) });
      continue;
    }

    if (isTableStart(lines, index)) {
      const headers = (splitTableRow(line) ?? []).map(parseInlines);
      const align = tableSeparator(lines[index + 1] ?? "") ?? headers.map(() => "left" as const);
      index += 2;
      const rows: HandoutInline[][][] = [];
      while (index < lines.length) {
        const current = lines[index] ?? "";
        if (!current.trim() || tableSeparator(current) || !splitTableRow(current)) break;
        const cells = splitTableRow(current) ?? [];
        rows.push(headers.map((_, cellIndex) => parseInlines(cells[cellIndex] ?? "")));
        index += 1;
      }
      blocks.push({ type: "table", align, headers, rows });
      continue;
    }

    const item = listItem(line);
    if (item) {
      const items: { checked: boolean | null; inlines: HandoutInline[] }[] = [];
      const ordered = item.ordered;
      while (index < lines.length) {
        const next = listItem(lines[index] ?? "");
        if (!next || next.ordered !== ordered) break;
        items.push({ checked: next.checked, inlines: parseInlines(next.text) });
        index += 1;
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }

    const paragraph: string[] = [];
    while (index < lines.length) {
      const current = lines[index] ?? "";
      if (
        !current.trim() ||
        current.startsWith("```") ||
        current.startsWith(">") ||
        /^(#{1,3})\s+/.test(current) ||
        /^---+$/.test(current.trim()) ||
        listItem(current) ||
        isTableStart(lines, index)
      ) {
        break;
      }
      paragraph.push(current.trim());
      index += 1;
    }
    blocks.push({ type: "paragraph", inlines: parseInlines(paragraph.join(" ")) });
  }

  return blocks;
}
