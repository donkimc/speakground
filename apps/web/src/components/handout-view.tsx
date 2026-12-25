import { type HandoutInline, parseHandout } from "@fluentloop/core";

function Inlines({ items }: { items: HandoutInline[] }) {
  return (
    <>
      {items.map((item, index) => {
        if (item.type === "strong") return <strong key={index}>{item.text}</strong>;
        if (item.type === "em") return <em key={index}>{item.text}</em>;
        if (item.type === "code") {
          return (
            <code key={index} className="rounded bg-muted px-1 font-mono text-[0.9em]">
              {item.text}
            </code>
          );
        }
        if (item.type === "link") {
          return (
            <a
              key={index}
              href={item.href}
              className="font-medium text-primary underline"
              target="_blank"
              rel="noreferrer"
            >
              {item.text}
            </a>
          );
        }
        return <span key={index}>{item.text}</span>;
      })}
    </>
  );
}

function alignClass(align: "left" | "center" | "right" | undefined): string {
  if (align === "center") return "text-center";
  if (align === "right") return "text-right";
  return "text-left";
}

/** A Markdown outline, shown as a document. */
export function HandoutView({ markdown }: { markdown: string }) {
  const blocks = parseHandout(markdown);
  return (
    <article
      id="topic-outline"
      className="space-y-4 rounded-lg border border-border bg-card px-5 py-6"
    >
      {blocks.map((block, index) => {
        if (block.type === "heading" && block.level === 1) {
          return (
            <h1 key={index} className="text-2xl font-bold tracking-tight">
              <Inlines items={block.inlines} />
            </h1>
          );
        }
        if (block.type === "heading" && block.level === 2) {
          return (
            <h2 key={index} className="pt-2 text-xl font-semibold">
              <Inlines items={block.inlines} />
            </h2>
          );
        }
        if (block.type === "heading") {
          return (
            <h3 key={index} className="text-lg font-semibold">
              <Inlines items={block.inlines} />
            </h3>
          );
        }
        if (block.type === "paragraph") {
          return (
            <p key={index} className="leading-relaxed">
              <Inlines items={block.inlines} />
            </p>
          );
        }
        if (block.type === "quote") {
          return (
            <blockquote
              key={index}
              className="border-l-4 border-primary pl-4 text-muted-foreground"
            >
              <Inlines items={block.inlines} />
            </blockquote>
          );
        }
        if (block.type === "code") {
          return (
            <pre
              key={index}
              className="overflow-x-auto rounded-lg bg-muted px-3 py-3 font-mono text-sm"
            >
              {block.text}
            </pre>
          );
        }
        if (block.type === "rule") return <hr key={index} className="border-border" />;
        if (block.type === "table") {
          return (
            <div key={index} className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr>
                    {block.headers.map((cell, cellIndex) => (
                      <th
                        key={cellIndex}
                        className={`border border-border bg-muted px-3 py-2 font-semibold ${alignClass(block.align[cellIndex])}`}
                      >
                        <Inlines items={cell} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {row.map((cell, cellIndex) => (
                        <td
                          key={cellIndex}
                          className={`border border-border px-3 py-2 align-top ${alignClass(block.align[cellIndex])}`}
                        >
                          <Inlines items={cell} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        const ListTag = block.ordered ? "ol" : "ul";
        return (
          <ListTag
            key={index}
            className={block.ordered ? "list-decimal space-y-1 pl-5" : "space-y-1 pl-1"}
          >
            {block.items.map((item, itemIndex) => (
              <li
                key={itemIndex}
                className={item.checked === null ? "list-disc" : "flex items-start gap-2"}
              >
                {item.checked === null ? null : (
                  <span
                    aria-hidden
                    className="mt-1 inline-flex size-4 shrink-0 items-center justify-center rounded border border-border text-xs"
                  >
                    {item.checked ? "✓" : ""}
                  </span>
                )}
                <span>
                  <Inlines items={item.inlines} />
                </span>
              </li>
            ))}
          </ListTag>
        );
      })}
    </article>
  );
}
