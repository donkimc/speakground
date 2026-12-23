"use client";

import type { Locale, StudyPracticeKind, StudyPracticePublicQuestion } from "@fluentloop/core";
import { Button, Input, KoreanHint, Label } from "@fluentloop/ui";
import { useState, useTransition } from "react";

import type { PracticeResult, StudyView } from "@/lib/study";

type PackView = Extract<StudyView, { status: "draft" | "published" }>;

const OPTION_TONES = [
  "bg-primary text-primary-foreground",
  "bg-accent text-accent-foreground",
  "bg-muted text-foreground",
  "border-2 border-border bg-card text-foreground",
] as const;

function labels(locale: Locale) {
  if (locale === "ko") {
    return {
      practice: "연습",
      help: "문제 수를 고르면 짝 맞추기, 퀴즈, 쓰기가 섞여 나와요.",
      count: "문제 수",
      start: "연습 시작",
      starting: "준비 중…",
      question: "문제",
      match: "짝 맞추기",
      quiz: "퀴즈",
      written: "쓰기",
      matchHelp: "알맞은 뜻을 고르세요.",
      quizHelp: "알맞은 답을 고르세요.",
      writtenHelp: "영어 단어나 표현을 쓰세요.",
      yourAnswer: "내 답",
      next: "다음",
      previous: "이전",
      check: "채점하기",
      scoring: "채점 중…",
      again: "다시 연습",
      evaluation: "평가",
      correct: "맞음",
      review: "다시 보기",
      youChose: "내 답",
      answer: "정답",
      missed: "틀린 단어는 노트에 들어갔어요.",
      publishFirst: "공개한 뒤에 멤버가 연습할 수 있어요.",
    };
  }
  return {
    practice: "Practice",
    help: "Choose how many questions. Match, quiz, and writing are mixed together.",
    count: "How many questions",
    start: "Start practice",
    starting: "Preparing…",
    question: "Question",
    match: "Match",
    quiz: "Quiz",
    written: "Write",
    matchHelp: "Choose the matching meaning.",
    quizHelp: "Choose the best answer.",
    writtenHelp: "Write the English word or phrase.",
    yourAnswer: "Your answer",
    next: "Next",
    previous: "Previous",
    check: "See evaluation",
    scoring: "Scoring…",
    again: "Practice again",
    evaluation: "Evaluation",
    correct: "Correct",
    review: "Review",
    youChose: "You answered",
    answer: "Answer",
    missed: "Missed words went to your notebook.",
    publishFirst: "Members can practice after you publish.",
  };
}

function kindLabel(kind: StudyPracticeKind, copy: ReturnType<typeof labels>) {
  if (kind === "match") return copy.match;
  if (kind === "written") return copy.written;
  return copy.quiz;
}

function kindHelp(kind: StudyPracticeKind, copy: ReturnType<typeof labels>) {
  if (kind === "match") return copy.matchHelp;
  if (kind === "written") return copy.writtenHelp;
  return copy.quizHelp;
}

export function StudyPractice({
  view,
  showKorean,
  locale,
}: {
  view: PackView;
  showKorean: boolean;
  locale: Locale;
}) {
  const copy = labels(locale);
  const [count, setCount] = useState(Math.min(8, view.practiceMax) || view.practiceMin);
  const [questions, setQuestions] = useState<StudyPracticePublicQuestion[] | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<PracticeResult | null>(view.result);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const ready = view.status === "published" || view.canManage;

  function start() {
    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch(
          `/api/events/${encodeURIComponent(view.eventId)}/study/practice`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ count }),
          },
        );
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
          questions?: StudyPracticePublicQuestion[];
        };
        if (!response.ok || !data.questions) {
          setError(data.error ?? "Could not start practice.");
          return;
        }
        setQuestions(data.questions);
        setAnswers(data.questions.map(() => ""));
        setStep(0);
        setResult(null);
      } catch {
        setError("Could not reach the server.");
      }
    });
  }

  function submit() {
    if (!questions || answers.some((answer) => answer.trim().length === 0)) {
      setError("Answer every question.");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch(
          `/api/events/${encodeURIComponent(view.eventId)}/study/practice/score`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              answers: questions.map((question, index) => ({
                id: question.id,
                value: answers[index] ?? "",
              })),
            }),
          },
        );
        const data = (await response.json().catch(() => ({}))) as PracticeResult & {
          error?: string;
        };
        if (!response.ok) {
          setError(data.error ?? "Could not score this practice.");
          return;
        }
        setResult({
          score: data.score,
          total: data.total,
          evaluationEn: data.evaluationEn,
          evaluationKo: data.evaluationKo,
          review: data.review,
        });
        setQuestions(null);
      } catch {
        setError("Could not reach the server.");
      }
    });
  }

  if (result && !questions) {
    return (
      <section className="space-y-3" aria-labelledby="practice-heading">
        <h2 id="practice-heading" className="text-xl font-semibold">
          {copy.evaluation}: {result.score} / {result.total}
        </h2>
        <p>{result.evaluationEn}</p>
        {showKorean ? <KoreanHint>{result.evaluationKo}</KoreanHint> : null}
        <p className="text-sm text-muted-foreground">{copy.missed}</p>
        <ol className="space-y-3">
          {result.review.map((item, index) => (
            <li
              key={`${item.id}-${index}`}
              className="space-y-1 rounded-lg border border-border bg-card px-4 py-3"
            >
              <p className="text-sm font-medium text-primary">
                {index + 1}. {kindLabel(item.kind, copy)} ·{" "}
                {item.correct ? copy.correct : copy.review}
              </p>
              <p>{item.prompt}</p>
              {item.correct ? null : (
                <p className="text-sm text-muted-foreground">
                  {copy.youChose}: {item.given}
                </p>
              )}
              <p className="text-sm">
                {copy.answer}: <span className="font-medium">{item.answer}</span>
              </p>
              <p className="text-sm text-muted-foreground">{item.explanationEn}</p>
              {showKorean && item.explanationKo ? (
                <KoreanHint>{item.explanationKo}</KoreanHint>
              ) : null}
            </li>
          ))}
        </ol>
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="button" className="w-full" disabled={pending} onClick={() => setResult(null)}>
          {copy.again}
        </Button>
      </section>
    );
  }

  if (!questions) {
    return (
      <section className="space-y-4" aria-labelledby="practice-heading">
        <h2 id="practice-heading" className="text-xl font-semibold">
          {copy.practice}
        </h2>
        <p className="text-sm text-muted-foreground">{ready ? copy.help : copy.publishFirst}</p>
        {showKorean ? (
          <KoreanHint>
            {ready
              ? "문제 수를 고르면 짝 맞추기, 퀴즈, 쓰기가 섞여 나와요."
              : "공개한 뒤에 멤버가 연습할 수 있어요."}
          </KoreanHint>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="practice-count">{copy.count}</Label>
          <Input
            id="practice-count"
            type="number"
            min={view.practiceMin}
            max={view.practiceMax}
            value={count}
            onChange={(event) => setCount(Number(event.target.value))}
          />
          <p className="text-sm text-muted-foreground">
            {view.practiceMin}–{view.practiceMax}
          </p>
        </div>
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <Button
          type="button"
          className="w-full"
          disabled={pending || !ready || count < view.practiceMin || count > view.practiceMax}
          onClick={start}
        >
          {pending ? copy.starting : copy.start}
        </Button>
      </section>
    );
  }

  const item = questions[step];
  const last = step === questions.length - 1;
  if (!item) return null;

  return (
    <section className="space-y-4" aria-labelledby="practice-heading">
      <h2 id="practice-heading" className="text-xl font-semibold">
        {copy.practice}
      </h2>
      <p className="text-sm font-medium">
        {copy.question} {step + 1} / {questions.length} · {kindLabel(item.kind, copy)}
      </p>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full bg-primary"
          style={{ width: `${((step + 1) / questions.length) * 100}%` }}
        />
      </div>
      <p className="text-sm text-muted-foreground">{kindHelp(item.kind, copy)}</p>
      <p className="text-lg font-semibold">{item.prompt}</p>
      {item.kind === "written" ? (
        <div className="space-y-2">
          <Label htmlFor="practice-written">{copy.yourAnswer}</Label>
          <Input
            id="practice-written"
            value={answers[step] ?? ""}
            onChange={(event) =>
              setAnswers((current) =>
                current.map((value, index) => (index === step ? event.target.value : value)),
              )
            }
          />
        </div>
      ) : (
        <div className="grid gap-3">
          {item.options.map((option, optionIndex) => (
            <button
              key={option}
              type="button"
              aria-pressed={answers[step] === option}
              onClick={() =>
                setAnswers((current) =>
                  current.map((value, index) => (index === step ? option : value)),
                )
              }
              className={`min-h-14 rounded-[14px] px-4 py-3 text-left text-base font-bold focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${OPTION_TONES[optionIndex] ?? OPTION_TONES[3]} ${answers[step] === option ? "ring-2 ring-ring" : ""}`}
            >
              {option}
            </button>
          ))}
        </div>
      )}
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
          <Button
            type="button"
            className="flex-1"
            disabled={pending || (answers[step] ?? "").trim().length === 0}
            onClick={submit}
          >
            {pending ? copy.scoring : copy.check}
          </Button>
        ) : (
          <Button
            type="button"
            className="flex-1"
            disabled={(answers[step] ?? "").trim().length === 0}
            onClick={() => setStep(step + 1)}
          >
            {copy.next}
          </Button>
        )}
      </div>
    </section>
  );
}
