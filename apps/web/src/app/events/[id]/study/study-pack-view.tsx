"use client";

import { Badge, Button, Flashcard, KoreanHint, ListenButton } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { PromptBox } from "@/components/prompt-box";
import type { StudyCardView, StudyView } from "@/lib/study";

import { StudyPackMaker } from "./study-pack-maker";

const SECTIONS = [
  { id: "words", label: "Words" },
  { id: "idioms", label: "Idioms" },
  { id: "talk", label: "Talk" },
  { id: "quiz", label: "Quiz" },
] as const;

export function StudyPackView({ view, showKorean }: { view: StudyView; showKorean: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [replacing, setReplacing] = useState(false);

  function call(url: string, method: string, body?: unknown) {
    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        if (!response.ok) {
          setError(data.error ?? "Could not do that.");
          return;
        }
        router.refresh();
      } catch {
        setError("Could not reach the server.");
      }
    });
  }

  const base = `/api/events/${encodeURIComponent(view.eventId)}/study`;
  const errorBox = error ? (
    <p className="text-sm text-danger" role="alert">
      {error}
    </p>
  ) : null;

  if (view.status === "none") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Study for this meetup</h1>
        <p className="text-muted-foreground">{view.title}</p>
        {view.canManage ? (
          <>
            <p className="text-muted-foreground">
              You can check the pack before members see it.
            </p>
            {showKorean ? (
              <KoreanHint>자료를 만든 뒤, 멤버에게 보이기 전에 확인할 수 있어요.</KoreanHint>
            ) : null}
            <StudyPackMaker
              eventId={view.eventId}
              topic={view.topic}
              briefPrompt={view.briefPrompt}
              showKorean={showKorean}
              replaces={false}
            />
          </>
        ) : (
          <>
            <p className="text-muted-foreground">The host hasn&apos;t shared a study pack yet.</p>
            <KoreanHint>아직 학습 자료가 공개되지 않았어요.</KoreanHint>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        {view.status === "draft" ? <Badge>Draft · only hosts can see this</Badge> : null}
        <p className="text-sm font-medium text-primary">{view.title}</p>
        <h1 className="text-2xl font-bold tracking-tight">{view.topic}</h1>
        {showKorean ? <KoreanHint>{view.topicKo}</KoreanHint> : null}
        <p>{view.introEn}</p>
        {showKorean ? <KoreanHint>{view.introKo}</KoreanHint> : null}
      </div>

      {view.canManage ? (
        <div className="space-y-2 rounded-lg border border-border bg-muted px-4 py-3">
          <p className="text-sm font-medium">Host</p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={pending}
              onClick={() => call(base, "PATCH", { published: view.status !== "published" })}
            >
              {view.status === "published" ? "Unpublish" : "Publish to members"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              aria-expanded={replacing}
              onClick={() => setReplacing((open) => !open)}
            >
              Make a new pack
            </Button>
          </div>
          {replacing ? (
            <StudyPackMaker
              eventId={view.eventId}
              topic={view.topic}
              briefPrompt={view.briefPrompt}
              showKorean={showKorean}
              replaces
            />
          ) : null}
          {errorBox}
        </div>
      ) : (
        errorBox
      )}

      {view.voicePrompt ? (
        <section className="space-y-2" aria-labelledby="voice-heading">
          <h2 id="voice-heading" className="text-lg font-semibold">
            AI voice conversation
          </h2>
          <p className="text-sm text-muted-foreground">
            Copy this into ChatGPT, Claude, or another voice chat. It runs a spoken conversation
            on this topic: expression, pronunciation, and the ideas in the instructions.
          </p>
          {showKorean ? (
            <KoreanHint>
              ChatGPT, Claude, 또는 음성 대화에 붙여 넣으세요. 표현, 발음, 그리고 이 주제로
              말합니다.
            </KoreanHint>
          ) : null}
          <PromptBox id="voice-prompt" label="AI voice prompt" value={view.voicePrompt} />
        </section>
      ) : null}

      <nav aria-label="Study sections" className="sticky top-0 z-10 -mx-4 bg-background px-4 py-2">
        <ul className="flex gap-2">
          {SECTIONS.map((section) => (
            <li key={section.id} className="flex-1">
              <a
                href={`#${section.id}`}
                className="flex h-9 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {section.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <CardSection
        id="words"
        title="Words"
        ko="단어"
        cards={view.vocabulary}
        eventId={view.eventId}
        canSave={view.status === "published"}
        showKorean={showKorean}
      />
      <CardSection
        id="idioms"
        title="Idioms"
        ko="관용 표현"
        cards={view.idioms}
        eventId={view.eventId}
        canSave={view.status === "published"}
        showKorean={showKorean}
      />

      <section id="talk" className="scroll-mt-16 space-y-3" aria-labelledby="talk-heading">
        <h2 id="talk-heading" className="text-xl font-semibold">
          Talk
        </h2>
        <p className="text-sm text-muted-foreground">
          Think about your answers before the meetup. Try the sentence starters.
        </p>
        <ol className="space-y-3">
          {view.discussion.map((item, index) => (
            <li
              key={item.question}
              className="space-y-2 rounded-lg border border-border bg-card px-4 py-3"
            >
              <p className="font-medium">
                {index + 1}. {item.question}
              </p>
              <ListenButton text={item.question} />
              {showKorean ? <KoreanHint>{item.questionKo}</KoreanHint> : null}
              <ul className="list-inside list-disc text-sm text-muted-foreground">
                {item.starters.map((starter) => (
                  <li key={starter}>{starter}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>

      <Quiz view={view} showKorean={showKorean} />
    </div>
  );
}

function CardSection({
  id,
  title,
  ko,
  cards,
  eventId,
  canSave,
  showKorean,
}: {
  id: string;
  title: string;
  ko: string;
  cards: StudyCardView[];
  eventId: string;
  canSave: boolean;
  showKorean: boolean;
}) {
  const [saved, setSaved] = useState(
    () => new Set(cards.filter((c) => c.saved).map((c) => c.term)),
  );
  const [pendingTerm, setPendingTerm] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(term: string) {
    setPendingTerm(term);
    setError(null);
    try {
      const response = await fetch(`/api/events/${encodeURIComponent(eventId)}/study/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ term }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not save the card.");
        return;
      }
      setSaved((current) => new Set(current).add(term));
    } catch {
      setError("Could not reach the server.");
    } finally {
      setPendingTerm(null);
    }
  }

  return (
    <section id={id} className="scroll-mt-16 space-y-3" aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className="text-xl font-semibold">
        {title}
      </h2>
      {showKorean ? <KoreanHint>{ko}</KoreanHint> : null}
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <ul className="space-y-3">
        {cards.map((card) => (
          <li key={card.term}>
            <Flashcard
              term={card.term}
              example={card.example}
              meaning={card.meaningEn}
              meaningKo={card.meaningKo}
              note={card.usage}
              showKorean={showKorean}
              footer={
                canSave ? (
                  saved.has(card.term) ? (
                    <p className="text-sm text-success" role="status">
                      In your notebook
                    </p>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={pendingTerm === card.term}
                      onClick={() => void save(card.term)}
                    >
                      Save to notebook
                    </Button>
                  )
                ) : null
              }
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Quiz({
  view,
  showKorean,
}: {
  view: Extract<StudyView, { status: "draft" | "published" }>;
  showKorean: boolean;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<(number | null)[]>(() => view.quiz.map(() => null));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (view.result) {
    return (
      <section id="quiz" className="scroll-mt-16 space-y-3" aria-labelledby="quiz-heading">
        <h2 id="quiz-heading" className="text-xl font-semibold">
          Quiz: {view.result.score} of {view.result.total}
        </h2>
        <p className="text-sm text-muted-foreground">Missed words went to your notebook.</p>
        <ol className="space-y-3">
          {view.result.review.map((item, index) => {
            const correct = item.chosen === item.answerIndex;
            return (
              <li
                key={item.question}
                className="space-y-1 rounded-lg border border-border bg-card px-4 py-3"
              >
                <p className="text-sm font-medium text-primary">
                  {index + 1}. {correct ? "Correct" : "Review"}
                </p>
                <p>{item.question}</p>
                {correct ? null : (
                  <p className="text-sm text-muted-foreground">
                    You chose: {item.options[item.chosen] ?? "nothing"}
                  </p>
                )}
                <p className="text-sm">
                  Answer: <span className="font-medium">{item.options[item.answerIndex]}</span>
                </p>
                <p className="text-sm text-muted-foreground">{item.explanationEn}</p>
                {showKorean ? <KoreanHint>{item.explanationKo}</KoreanHint> : null}
              </li>
            );
          })}
        </ol>
      </section>
    );
  }

  const ready = view.status === "published";
  const complete = answers.every((answer) => answer !== null);

  return (
    <section id="quiz" className="scroll-mt-16 space-y-3" aria-labelledby="quiz-heading">
      <h2 id="quiz-heading" className="text-xl font-semibold">
        Quiz
      </h2>
      <p className="text-sm text-muted-foreground">
        {ready
          ? "One try. Missed words go to your notebook."
          : "Members can take the quiz after you publish."}
      </p>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!complete) {
            setError("Answer every question.");
            return;
          }
          setError(null);
          startTransition(async () => {
            try {
              const response = await fetch(
                `/api/events/${encodeURIComponent(view.eventId)}/study/quiz`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ answers }),
                },
              );
              const data = (await response.json().catch(() => ({}))) as { error?: string };
              if (!response.ok) {
                setError(data.error ?? "Could not score the quiz.");
                return;
              }
              router.refresh();
            } catch {
              setError("Could not reach the server.");
            }
          });
        }}
      >
        {view.quiz.map((item, index) => (
          <fieldset
            key={item.question}
            className="space-y-2 rounded-lg border border-border bg-card px-4 py-3"
          >
            <legend className="sr-only">Question {index + 1}</legend>
            <p className="font-medium">
              {index + 1}. {item.question}
            </p>
            {item.options.map((option, optionIndex) => (
              <label
                key={option}
                className="flex min-h-11 items-center gap-3 rounded-md px-2 hover:bg-muted"
              >
                <input
                  type="radio"
                  name={`q${index}`}
                  className="size-4 accent-primary"
                  disabled={!ready}
                  checked={answers[index] === optionIndex}
                  onChange={() =>
                    setAnswers((current) =>
                      current.map((value, i) => (i === index ? optionIndex : value)),
                    )
                  }
                />
                <span>{option}</span>
              </label>
            ))}
          </fieldset>
        ))}
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        {ready ? (
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Scoring…" : "Check answers"}
          </Button>
        ) : null}
      </form>
    </section>
  );
}
