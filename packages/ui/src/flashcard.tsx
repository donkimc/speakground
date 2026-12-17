"use client";

import { type ReactNode, useId, useState } from "react";

import { Button } from "./button";
import { KoreanHint } from "./korean-hint";
import { ListenButton } from "./listen-button";

/**
 * A word or idiom card. The front shows the term and an example; "Show meaning"
 * reveals the English meaning and, when enabled, the Korean below it.
 */
export function Flashcard({
  term,
  example,
  meaning,
  meaningKo,
  note,
  showKorean = true,
  footer,
}: {
  term: string;
  example: string;
  meaning: string;
  meaningKo?: string;
  note?: string;
  showKorean?: boolean;
  footer?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card px-4 py-4">
      <p className="text-lg font-semibold">{term}</p>
      <p className="text-sm text-muted-foreground">{example}</p>
      <div className="flex flex-wrap items-start gap-2">
        <ListenButton text={example} />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Hide meaning" : "Show meaning"}
        </Button>
      </div>
      <div id={panelId} hidden={!open} className="space-y-1 border-t border-border pt-3">
        <p>{meaning}</p>
        {showKorean && meaningKo ? <KoreanHint>{meaningKo}</KoreanHint> : null}
        {note ? <p className="text-sm text-muted-foreground">When to use: {note}</p> : null}
      </div>
      {footer}
    </div>
  );
}
