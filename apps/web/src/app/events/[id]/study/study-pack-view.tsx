"use client";

import type { Locale } from "@fluentloop/core";
import { Badge, Button, Flashcard, KoreanHint, ListenButton } from "@fluentloop/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { PromptBox } from "@/components/prompt-box";
import type { StudyCardView, StudyView } from "@/lib/study";

import { StudyPackMaker } from "./study-pack-maker";
import { StudyPractice } from "./study-practice";

type SectionId = "vocabulary" | "idioms" | "expressions" | "materials" | "practice";

function labels(locale: Locale) {
  if (locale === "ko") {
    return {
      vocabulary: "단어",
      idioms: "관용구",
      expressions: "표현",
      materials: "자료",
      practice: "연습",
      sections: "공부 종류",
      back: "종류로 돌아가기",
      talkHelp: "모임 전에 답을 생각해 보세요. 문장 시작을 써 보세요.",
      materialsHelp: "이 모임의 소개와 개요예요.",
      outline: "주제 개요",
      voice: "AI 음성 대화",
      voiceHelp: "ChatGPT, Claude, 또는 다른 음성 대화에 붙여 넣으세요.",
    };
  }
  return {
    vocabulary: "Vocabulary",
    idioms: "Idioms",
    expressions: "Expressions",
    materials: "Materials",
    practice: "Practice",
    sections: "Study sections",
    back: "Back to sections",
    talkHelp: "Think about your answers before the meetup. Try the sentence starters.",
    materialsHelp: "The intro and outline for this meetup.",
    outline: "Topic outline",
    voice: "AI voice conversation",
    voiceHelp:
      "Copy this into ChatGPT, Claude, or another voice chat. It runs a spoken conversation on this topic.",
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
    { id: "practice", label: copy.practice, count: `${view.practiceMin}–${view.practiceMax}` },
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
          {section === "practice" ? (
            <StudyPractice view={view} showKorean={showKorean} locale={locale} />
          ) : null}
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
