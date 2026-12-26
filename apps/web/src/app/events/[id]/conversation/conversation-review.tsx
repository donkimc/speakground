"use client";

import { TRANSCRIPT_MAX, TRANSCRIPT_MIN } from "@fluentloop/core";
import { Button, KoreanHint, Label, Textarea } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import type { ConversationReviewView } from "@/lib/conversation-review";

export function ConversationReview({
  view,
  showKorean,
}: {
  view: ConversationReviewView;
  showKorean: boolean;
}) {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Conversation review</h1>
        <KoreanHint>대화 돌아보기</KoreanHint>
        <p className="text-sm text-muted-foreground">{view.title}</p>
      </div>
      {view.review ? <ReviewBody view={view} showKorean={showKorean} /> : null}
      <ReviewForm view={view} />
    </div>
  );
}

function ReviewBody({ view, showKorean }: { view: ConversationReviewView; showKorean: boolean }) {
  const review = view.review;
  if (!review) return null;
  const added =
    review.addedBy.length > 0
      ? `Added ${review.addedLabel} by ${review.addedBy}`
      : `Added ${review.addedLabel}`;

  return (
    <div className="space-y-8">
      <p className="text-sm text-muted-foreground">{added}</p>
      <section className="space-y-2" aria-labelledby="summary-heading">
        <h2 id="summary-heading" className="text-lg font-semibold">
          What we discussed
        </h2>
        <KoreanHint>우리가 이야기한 것</KoreanHint>
        <p className="leading-relaxed whitespace-pre-wrap">{review.summaryEn}</p>
        {showKorean ? <KoreanHint>{review.summaryKo}</KoreanHint> : null}
      </section>

      <section className="space-y-3" aria-labelledby="expression-heading">
        <h2 id="expression-heading" className="text-lg font-semibold">
          Expression
        </h2>
        <KoreanHint>표현</KoreanHint>
        <p className="leading-relaxed">{review.expressionOverviewEn}</p>
        {showKorean ? <KoreanHint>{review.expressionOverviewKo}</KoreanHint> : null}
        <ul className="space-y-3">
          {review.changes.map((change) => (
            <li
              key={change.original}
              className="space-y-2 rounded-lg border border-border bg-card px-4 py-3"
            >
              <p>
                <span className="text-sm text-muted-foreground">Said: </span>
                {change.original}
              </p>
              <p>
                <span className="text-sm text-muted-foreground">Clearer: </span>
                {change.suggestion}
              </p>
              <p className="text-sm leading-relaxed">{change.noteEn}</p>
              {showKorean ? <KoreanHint>{change.noteKo}</KoreanHint> : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3" aria-labelledby="vocabulary-heading">
        <h2 id="vocabulary-heading" className="text-lg font-semibold">
          Vocabulary
        </h2>
        <KoreanHint>어휘</KoreanHint>
        <p className="leading-relaxed">{review.vocabularyOverviewEn}</p>
        {showKorean ? <KoreanHint>{review.vocabularyOverviewKo}</KoreanHint> : null}
        <ul className="space-y-3">
          {review.words.map((word) => (
            <li
              key={word.term}
              className="space-y-2 rounded-lg border border-border bg-card px-4 py-3"
            >
              <p className="font-semibold">{word.term}</p>
              <p>{word.meaningEn}</p>
              {showKorean ? <KoreanHint>{word.meaningKo}</KoreanHint> : null}
              <p className="leading-relaxed">{word.example}</p>
              <p className="text-sm leading-relaxed text-muted-foreground">{word.whyEn}</p>
              {showKorean ? <KoreanHint>{word.whyKo}</KoreanHint> : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3" aria-labelledby="content-heading">
        <h2 id="content-heading" className="text-lg font-semibold">
          What to add next time
        </h2>
        <KoreanHint>다음에 더할 내용</KoreanHint>
        <p className="leading-relaxed">{review.contentOverviewEn}</p>
        {showKorean ? <KoreanHint>{review.contentOverviewKo}</KoreanHint> : null}
        <ul className="list-disc space-y-3 pl-5">
          {review.ideas.map((idea) => (
            <li key={idea.en} className="space-y-1">
              <p className="leading-relaxed">{idea.en}</p>
              {showKorean ? <KoreanHint>{idea.ko}</KoreanHint> : null}
            </li>
          ))}
        </ul>
      </section>

      <details className="rounded-lg border border-border bg-card px-4 py-3">
        <summary className="cursor-pointer font-semibold">
          Transcript{" "}
          <span lang="ko" className="font-normal text-korean">
            받아쓰기
          </span>
        </summary>
        <p className="mt-3 leading-relaxed whitespace-pre-wrap">{review.transcript}</p>
      </details>
    </div>
  );
}

function TranscriptTools() {
  return (
    <>
      <p className="text-sm leading-relaxed text-muted-foreground">
        Record with a phone or a conference speaker in the middle of the table. Transcribe that
        recording in CLOVA Note, Daglo, or Otter, then paste the text here.
      </p>
      <KoreanHint>
        테이블 가운데 휴대폰이나 회의용 스피커로 녹음하세요. 클로바노트, 다글로, 오터에서 글로 바꾼
        뒤 여기에 붙여 넣으세요.
      </KoreanHint>
    </>
  );
}

function ReviewForm({ view }: { view: ConversationReviewView }) {
  const router = useRouter();
  const [open, setOpen] = useState(!view.review);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!view.canManage) {
    if (view.review) return null;
    return (
      <div className="space-y-2">
        <p className="leading-relaxed">
          {view.open
            ? "A host or cohost can add the transcript."
            : "This opens after the meetup ends. A host or cohost pastes the transcript, and the group gets one review of expression, vocabulary, and what you discussed."}
        </p>
        <KoreanHint>
          {view.open
            ? "호스트나 운영진이 받아쓰기를 올릴 수 있어요."
            : "모임이 끝난 뒤에 열려요. 호스트나 운영진이 받아쓰기를 올리면, 표현과 어휘, 대화 내용에 대한 모임 평가가 나와요."}
        </KoreanHint>
        <TranscriptTools />
      </div>
    );
  }

  if (!view.open) {
    if (view.review) return null;
    return (
      <div className="space-y-2">
        <p className="leading-relaxed">
          {view.cancelled
            ? "Cancelled meetups do not get a conversation review."
            : "This opens after the meetup ends. Paste the transcript then, and the group gets one review of expression, vocabulary, and what you discussed."}
        </p>
        {view.cancelled ? (
          <KoreanHint>취소된 모임에는 대화 평가가 없어요.</KoreanHint>
        ) : (
          <>
            <KoreanHint>
              모임이 끝난 뒤에 받아쓰기를 올리면, 표현과 어휘, 대화 내용에 대한 모임 평가가 나와요.
            </KoreanHint>
            <TranscriptTools />
          </>
        )}
      </div>
    );
  }

  function readFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (
      file.type.startsWith("audio/") ||
      file.type.startsWith("video/") ||
      file.type.startsWith("image/")
    ) {
      setError("Upload the transcript as text. The recording stays in the other app.");
      return;
    }
    if (file.size > TRANSCRIPT_MAX * 4) {
      setError("This transcript is too long. Keep it under 80,000 characters.");
      return;
    }
    file
      .text()
      .then((text) => {
        if (text.length > TRANSCRIPT_MAX) {
          setError("This transcript is too long. Keep it under 80,000 characters.");
          return;
        }
        setTranscript(text);
      })
      .catch(() => setError("Could not read that file."));
  }

  function submit() {
    if (view.review && !window.confirm("Replace the conversation review for everyone?")) return;
    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch(`/api/events/${view.eventId}/conversation`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transcript }),
        });
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        if (!response.ok) {
          setError(data.error ?? "Could not review this conversation.");
          return;
        }
        setTranscript("");
        setOpen(false);
        router.refresh();
      } catch {
        setError("Could not reach the server.");
      }
    });
  }

  if (view.review && !open) {
    return (
      <Button type="button" variant="secondary" className="w-full" onClick={() => setOpen(true)}>
        Replace the transcript
      </Button>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="space-y-2">
        <h2 className="text-lg font-semibold">
          {view.review ? "Replace the transcript" : "Add the transcript"}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          This reviews the group, not each person. Paste the text or upload a text file. The
          recording stays in the other app.
        </p>
        <TranscriptTools />
      </div>
      <div className="space-y-2">
        <Label htmlFor="transcript">Transcript</Label>
        <Textarea
          id="transcript"
          name="transcript"
          required
          minLength={TRANSCRIPT_MIN}
          maxLength={TRANSCRIPT_MAX}
          value={transcript}
          onChange={(event) => setTranscript(event.target.value)}
          className="min-h-48"
        />
        <p className="text-sm text-muted-foreground">
          {transcript.trim().length.toLocaleString("en-US")} /{" "}
          {TRANSCRIPT_MAX.toLocaleString("en-US")} characters
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="transcript-file">Upload a text file</Label>
        <input
          id="transcript-file"
          type="file"
          accept=".txt,.md,.vtt,.srt,text/plain"
          className="block w-full text-base"
          onChange={(event) => {
            readFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <Button
        type="submit"
        className="w-full"
        disabled={pending || transcript.trim().length < TRANSCRIPT_MIN}
      >
        {pending ? "Reviewing the conversation…" : "Make the group review"}
      </Button>
      {view.review ? (
        <Button type="button" variant="secondary" className="w-full" onClick={() => setOpen(false)}>
          Keep the current review
        </Button>
      ) : null}
    </form>
  );
}
