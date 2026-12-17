"use client";

import { STUDY_INSTRUCTION_MAX, STUDY_INSTRUCTION_MIN } from "@fluentloop/core";
import { Button, KoreanHint, Label, Textarea } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function StudyPackMaker({
  eventId,
  topic,
  briefPrompt,
  showKorean,
  replaces,
}: {
  eventId: string;
  topic: string;
  briefPrompt: string;
  showKorean: boolean;
  replaces: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"instructions" | "auto">("instructions");
  const [instructions, setInstructions] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(briefPrompt);
      setCopied(true);
    } catch {
      setCopied(false);
      setError("Select the prompt and copy it.");
    }
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const brief = instructions.trim();
    if (mode === "instructions" && brief.length < STUDY_INSTRUCTION_MIN) {
      setError("Paste the full instructions from ChatGPT or Claude.");
      return;
    }
    if (mode === "auto" && !topic.trim()) {
      setError("Add a conversation topic to the event first.");
      return;
    }
    if (
      replaces &&
      !window.confirm("Make a new pack? It replaces this one and resets everyone's quiz answers.")
    ) {
      return;
    }
    setError(null);
    setPending(true);
    try {
      const response = await fetch(`/api/events/${encodeURIComponent(eventId)}/study`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "instructions" ? { instructions: brief } : {}),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not make the study pack.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={(event) => void onSubmit(event)}>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">How to make the pack</legend>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="study-mode"
            checked={mode === "instructions"}
            onChange={() => setMode("instructions")}
          />
          Use instructions I paste
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="study-mode"
            checked={mode === "auto"}
            onChange={() => setMode("auto")}
          />
          Generate by itself
        </label>
      </fieldset>

      {mode === "instructions" ? (
        <>
          <p className="text-sm text-muted-foreground">
            Copy this prompt into ChatGPT or Claude. It asks that AI to write instructions from
            this meetup. Paste the answer below, then make the pack.
          </p>
          {showKorean ? (
            <KoreanHint>
              이 프롬프트를 ChatGPT나 Claude에 붙여 넣으세요. 모임의 내용을 보고 지시문을 써
              줍니다. 그 답을 아래에 붙여 넣은 뒤 자료를 만드세요.
            </KoreanHint>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="study-brief-prompt">Prompt</Label>
            <Textarea id="study-brief-prompt" readOnly rows={10} value={briefPrompt} />
            <Button type="button" variant="secondary" onClick={() => void copyPrompt()}>
              {copied ? "Copied" : "Copy prompt"}
            </Button>
          </div>
          <div className="space-y-2">
            <Label htmlFor="study-instructions">Instructions</Label>
            <Textarea
              id="study-instructions"
              required
              minLength={STUDY_INSTRUCTION_MIN}
              maxLength={STUDY_INSTRUCTION_MAX}
              value={instructions}
              onChange={(event) => setInstructions(event.target.value)}
              placeholder="Paste the instructions from ChatGPT or Claude."
            />
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          {topic.trim()
            ? `SpeakGround writes the pack from “${topic}”. It does not follow a written brief.`
            : "Add a conversation topic to the event first."}
        </p>
      )}

      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <Button type="submit" className="w-full" disabled={pending || (mode === "auto" && !topic.trim())}>
        {pending ? "Making the study pack… (about 30 seconds)" : "Make study pack"}
      </Button>
    </form>
  );
}
