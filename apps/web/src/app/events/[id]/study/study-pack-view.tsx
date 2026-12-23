"use client";

import type { Locale } from "@fluentloop/core";
import { Badge, Button, Flashcard, KoreanHint, ListenButton } from "@fluentloop/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import { PromptBox } from "@/components/prompt-box";
import type { StudyCardView, StudyView } from "@/lib/study";

import { StudyPackMaker } from "./study-pack-maker";

type PackView = Extract<StudyView, { status: "draft" | "published" }>;
type SectionId = "vocabulary" | "idioms" | "expressions" | "materials" | "match" | "quiz";

const OPTION_TONES = [
  "bg-primary text-primary-foreground",
  "bg-accent text-accent-foreground",
  "bg-muted text-foreground",
  "border-2 border-border bg-card text-foreground",
] as const;

function labels(locale: Locale) {
  if (locale === "ko") {
    return {
      vocabulary: "단어",
      idioms: "관용구",
      expressions: "표현",
      materials: "자료",
      match: "짝 맞추기",
      quiz: "퀴즈",
      sections: "공부 종류",
      back: "종류로 돌아가기",
      talkHelp: "모임 전에 답을 생각해 보세요. 문장 시작을 써 보세요.",
      materialsHelp: "이 모임의 소개와 개요예요.",
      outline: "주제 개요",
      voice: "AI 음성 대화",
      voiceHelp: "ChatGPT, Claude, 또는 다른 음성 대화에 붙여 넣으세요.",
      matchHelp: "단어를 누른 뒤, 맞는 뜻을 누르세요.",
      matched: "맞춘 짝",
      quizHelp: "한 번에 한 문제예요.",
      question: "문제",
      next: "다음",
      previous: "이전",
      check: "답 확인",
      scoring: "채점 중…",
      answerAll: "모든 문제에 답해 주세요.",
      oneTry: "한 번만 풀 수 있어요. 틀린 단어는 노트에 들어가요.",
      publishFirst: "공개한 뒤에 멤버가 퀴즈를 풀 수 있어요.",
      missed: "틀린 단어는 노트에 들어갔어요.",
      correct: "맞음",
      review: "다시 보기",
      youChose: "고른 답",
      answer: "정답",
      nothing: "없음",
    };
  }
  return {
    vocabulary: "Vocabulary",
    idioms: "Idioms",
    expressions: "Expressions",
    materials: "Materials",
    match: "Match",
    quiz: "Quiz",
    sections: "Study sections",
    back: "Back to sections",
    talkHelp: "Think about your answers before the meetup. Try the sentence starters.",
    materialsHelp: "The intro and outline for this meetup.",
    outline: "Topic outline",
    voice: "AI voice conversation",
    voiceHelp:
      "Copy this into ChatGPT, Claude, or another voice chat. It runs a spoken conversation on this topic.",
    matchHelp: "Tap a word, then tap the meaning that matches.",
    matched: "Matched",
    quizHelp: "One question at a time.",
    question: "Question",
    next: "Next",
    previous: "Previous",
    check: "Check answers",
    scoring: "Scoring…",
    answerAll: "Answer every question.",
    oneTry: "One try. Missed words go to your notebook.",
    publishFirst: "Members can take the quiz after you publish.",
    missed: "Missed words went to your notebook.",
    correct: "Correct",
    review: "Review",
    youChose: "You chose",
    answer: "Answer",
    nothing: "nothing",
  };
}

export function StudyPackView({
  view,
  showKorean,
  locale,
}: {
  view: StudyView;
  showKorean: boolean;
  locale: Locale;
}) {
  const router = useRouter();
  const copy = labels(locale);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [replacing, setReplacing] = useState(false);
  const [section, setSection] = useState<SectionId | null>(null);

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
            <p className="text-muted-foreground">You can check the pack before members see it.</p>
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

  const sections: { id: SectionId; label: string; count: string }[] = [
    { id: "vocabulary", label: copy.vocabulary, count: String(view.vocabulary.length) },
    { id: "idioms", label: copy.idioms, count: String(view.idioms.length) },
    { id: "expressions", label: copy.expressions, count: String(view.discussion.length) },
    { id: "materials", label: copy.materials, count: view.hasOutline ? "2" : "1" },
    {
      id: "match",
      label: copy.match,
      count: String(Math.min(6, view.vocabulary.length + view.idioms.length)),
    },
    { id: "quiz", label: copy.quiz, count: String(view.quiz.length) },
  ];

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

      {section === null ? (
        <nav aria-label={copy.sections}>
          <ul className="grid grid-cols-2 gap-3">
            {sections.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setSection(item.id)}
                  className="flex min-h-28 w-full flex-col items-start justify-between rounded-[14px] border-2 border-b-4 border-border bg-card px-4 py-3 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <span className="text-lg font-bold">{item.label}</span>
                  <span className="text-sm text-muted-foreground">{item.count}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      ) : (
        <div className="space-y-4">
          <Button type="button" variant="secondary" onClick={() => setSection(null)}>
            {copy.back}
          </Button>
          {section === "vocabulary" ? (
            <CardSection
              title={copy.vocabulary}
              ko="단어"
              cards={view.vocabulary}
              eventId={view.eventId}
              canSave={view.status === "published"}
              showKorean={showKorean}
            />
          ) : null}
          {section === "idioms" ? (
            <CardSection
              title={copy.idioms}
              ko="관용 표현"
              cards={view.idioms}
              eventId={view.eventId}
              canSave={view.status === "published"}
              showKorean={showKorean}
            />
          ) : null}
          {section === "expressions" ? (
            <section className="space-y-3" aria-labelledby="expressions-heading">
              <h2 id="expressions-heading" className="text-xl font-semibold">
                {copy.expressions}
              </h2>
              <p className="text-sm text-muted-foreground">{copy.talkHelp}</p>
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
          ) : null}
          {section === "materials" ? (
            <section className="space-y-3" aria-labelledby="materials-heading">
              <h2 id="materials-heading" className="text-xl font-semibold">
                {copy.materials}
              </h2>
              <p className="text-sm text-muted-foreground">{copy.materialsHelp}</p>
              <div className="space-y-2 rounded-lg border border-border bg-card px-4 py-3">
                <p className="font-medium">{view.topic}</p>
                <p>{view.introEn}</p>
                {showKorean ? <KoreanHint>{view.introKo}</KoreanHint> : null}
                <p className="text-sm text-muted-foreground">{view.description}</p>
              </div>
              {view.hasOutline ? (
                <Button asChild variant="secondary" className="w-full">
                  <Link href={`/events/${view.eventId}/outline`}>{copy.outline}</Link>
                </Button>
              ) : null}
              {view.voicePrompt ? (
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold">{copy.voice}</h3>
                  <p className="text-sm text-muted-foreground">{copy.voiceHelp}</p>
                  <PromptBox id="voice-prompt" label="AI voice prompt" value={view.voicePrompt} />
                </div>
              ) : null}
            </section>
          ) : null}
          {section === "match" ? (
            <MatchGame view={view} showKorean={showKorean} copy={copy} />
          ) : null}
          {section === "quiz" ? <Quiz view={view} showKorean={showKorean} copy={copy} /> : null}
        </div>
      )}
    </div>
  );
}

function CardSection({
  title,
  ko,
  cards,
  eventId,
  canSave,
  showKorean,
}: {
  title: string;
  ko: string;
  cards: StudyCardView[];
  eventId: string;
  canSave: boolean;
  showKorean: boolean;
}) {
  const [saved, setSaved] = useState(
    () => new Set(cards.filter((card) => card.saved).map((card) => card.term)),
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
    <section className="space-y-3" aria-labelledby="cards-heading">
      <h2 id="cards-heading" className="text-xl font-semibold">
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

function MatchGame({
  view,
  showKorean,
  copy,
}: {
  view: PackView;
  showKorean: boolean;
  copy: ReturnType<typeof labels>;
}) {
  const pairs = useMemo(
    () =>
      [...view.vocabulary, ...view.idioms].slice(0, 6).map((card) => ({
        term: card.term,
        meaning: card.meaningEn,
        meaningKo: card.meaningKo,
      })),
    [view.idioms, view.vocabulary],
  );
  const meanings = useMemo(() => [...pairs].reverse(), [pairs]);
  const [pickedTerm, setPickedTerm] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [miss, setMiss] = useState<string | null>(null);

  function chooseMeaning(term: string) {
    if (!pickedTerm || matched.includes(term)) return;
    if (pickedTerm === term) {
      setMatched((current) => [...current, term]);
      setPickedTerm(null);
      setMiss(null);
      return;
    }
    setMiss(term);
    setPickedTerm(null);
  }

  return (
    <section className="space-y-3" aria-labelledby="match-heading">
      <h2 id="match-heading" className="text-xl font-semibold">
        {copy.match}
      </h2>
      <p className="text-sm text-muted-foreground">{copy.matchHelp}</p>
      <p className="text-sm font-medium" aria-live="polite">
        {copy.matched}: {matched.length} / {pairs.length}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <ul className="space-y-2">
          {pairs.map((pair) => {
            const done = matched.includes(pair.term);
            return (
              <li key={pair.term}>
                <button
                  type="button"
                  disabled={done}
                  aria-pressed={pickedTerm === pair.term}
                  onClick={() => {
                    setPickedTerm(pair.term);
                    setMiss(null);
                  }}
                  className={
                    done
                      ? "min-h-14 w-full rounded-[14px] bg-success/15 px-3 py-2 text-left font-medium"
                      : pickedTerm === pair.term
                        ? "min-h-14 w-full rounded-[14px] bg-primary px-3 py-2 text-left font-bold text-primary-foreground"
                        : "min-h-14 w-full rounded-[14px] border-2 border-border bg-card px-3 py-2 text-left font-medium"
                  }
                >
                  {pair.term}
                </button>
              </li>
            );
          })}
        </ul>
        <ul className="space-y-2">
          {meanings.map((pair) => {
            const done = matched.includes(pair.term);
            return (
              <li key={pair.term}>
                <button
                  type="button"
                  disabled={done || !pickedTerm}
                  onClick={() => chooseMeaning(pair.term)}
                  className={
                    done
                      ? "min-h-14 w-full rounded-[14px] bg-success/15 px-3 py-2 text-left text-sm"
                      : miss === pair.term
                        ? "min-h-14 w-full rounded-[14px] border-2 border-danger bg-card px-3 py-2 text-left text-sm"
                        : "min-h-14 w-full rounded-[14px] border-2 border-border bg-card px-3 py-2 text-left text-sm"
                  }
                >
                  {pair.meaning}
                  {showKorean ? (
                    <span lang="ko" className="mt-1 block text-korean">
                      {pair.meaningKo}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function Quiz({
  view,
  showKorean,
  copy,
}: {
  view: PackView;
  showKorean: boolean;
  copy: ReturnType<typeof labels>;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<(number | null)[]>(() => view.quiz.map(() => null));
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (view.result) {
    return (
      <section className="space-y-3" aria-labelledby="quiz-heading">
        <h2 id="quiz-heading" className="text-xl font-semibold">
          {copy.quiz}: {view.result.score} / {view.result.total}
        </h2>
        <p className="text-sm text-muted-foreground">{copy.missed}</p>
        <ol className="space-y-3">
          {view.result.review.map((item, index) => {
            const correct = item.chosen === item.answerIndex;
            return (
              <li
                key={item.question}
                className="space-y-1 rounded-lg border border-border bg-card px-4 py-3"
              >
                <p className="text-sm font-medium text-primary">
                  {index + 1}. {correct ? copy.correct : copy.review}
                </p>
                <p>{item.question}</p>
                {correct ? null : (
                  <p className="text-sm text-muted-foreground">
                    {copy.youChose}: {item.options[item.chosen] ?? copy.nothing}
                  </p>
                )}
                <p className="text-sm">
                  {copy.answer}:{" "}
                  <span className="font-medium">{item.options[item.answerIndex]}</span>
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
  const item = view.quiz[step];
  const last = step === view.quiz.length - 1;

  function submit() {
    if (answers.some((answer) => answer === null)) {
      setError(copy.answerAll);
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch(`/api/events/${encodeURIComponent(view.eventId)}/study/quiz`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers }),
        });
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
  }

  if (!item) return null;

  return (
    <section className="space-y-4" aria-labelledby="quiz-heading">
      <h2 id="quiz-heading" className="text-xl font-semibold">
        {copy.quiz}
      </h2>
      <p className="text-sm text-muted-foreground">{ready ? copy.oneTry : copy.publishFirst}</p>
      <p className="text-sm font-medium">
        {copy.question} {step + 1} / {view.quiz.length}
      </p>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full bg-primary"
          style={{ width: `${((step + 1) / view.quiz.length) * 100}%` }}
        />
      </div>
      <p className="text-lg font-semibold">{item.question}</p>
      <div className="grid gap-3">
        {item.options.map((option, optionIndex) => (
          <button
            key={option}
            type="button"
            disabled={!ready}
            aria-pressed={answers[step] === optionIndex}
            onClick={() =>
              setAnswers((current) =>
                current.map((value, index) => (index === step ? optionIndex : value)),
              )
            }
            className={`min-h-14 rounded-[14px] px-4 py-3 text-left text-base font-bold focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${OPTION_TONES[optionIndex] ?? OPTION_TONES[3]} ${answers[step] === optionIndex ? "ring-2 ring-ring" : ""}`}
          >
            {option}
          </button>
        ))}
      </div>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex gap-3">
        {step > 0 ? (
          <Button
            type="button"
            variant="secondary"
            className="flex-1"
            onClick={() => setStep(step - 1)}
          >
            {copy.previous}
          </Button>
        ) : null}
        {last ? (
          ready ? (
            <Button
              type="button"
              className="flex-1"
              disabled={pending || answers[step] === null}
              onClick={submit}
            >
              {pending ? copy.scoring : copy.check}
            </Button>
          ) : null
        ) : (
          <Button
            type="button"
            className="flex-1"
            disabled={answers[step] === null}
            onClick={() => setStep(step + 1)}
          >
            {copy.next}
          </Button>
        )}
      </div>
    </section>
  );
}
