import {
  STUDY_PACK_PROMPT_ID,
  type StudyDiscussion,
  type StudyIdiom,
  type StudyPack,
  studyPackInput,
  studyPackSchema,
  studyPackSystemPrompt,
} from "@fluentloop/ai";
import {
  adjustLevelFromScore,
  AGENT_IMPORT_PROMPT_ID,
  can,
  canSeeMeetupStudy,
  entryFromCard,
  findCard,
  hostStudyBriefPrompt,
  notebookKey,
  pickStudyPractice,
  publicStudyPracticeQuestion,
  scorePractice,
  scoreStudyPractice,
  STUDY_INSTRUCTION_MAX,
  STUDY_INSTRUCTION_MIN,
  STUDY_PRACTICE_MAX,
  STUDY_QUIZ_COUNT,
  studyPracticeCountBounds,
  studyPracticeEvaluation,
  type StudyPracticePublicQuestion,
  studyPracticeQuestionsByIds,
  type StudyPracticeReview,
  type StudyPracticeSource,
  voicePrompt,
} from "@fluentloop/core";
import {
  type EventRow,
  findQuizResponse,
  findRsvp,
  findStudyPack,
  listNotebook,
  saveDraftPack,
  savePublishedPack,
  saveQuizResponse,
  setPackPublished,
} from "@fluentloop/db";
import { studyPackProblems } from "@fluentloop/evals";
import { z } from "zod";

import { getDb } from "./db";
import { visibleEvent } from "./events";
import { getGroq } from "./groq";
import { readMemberLevel, saveMemberLevel } from "./level";
import type { Member } from "./member";
import { rememberMisses } from "./notebook";

export const quizAnswerSchema = z.object({
  answers: z.array(z.number().int().min(0).max(3)).length(STUDY_QUIZ_COUNT),
});

export const practiceStartSchema = z.object({
  count: z.number().int().min(1).max(STUDY_PRACTICE_MAX),
});

export const practiceAnswerSchema = z.object({
  answers: z
    .array(
      z.object({
        id: z.string().min(1).max(120),
        value: z.string().trim().min(1).max(200),
      }),
    )
    .min(1)
    .max(STUDY_PRACTICE_MAX),
});

const storedPracticeSchema = z.object({
  items: z.array(z.object({ id: z.string(), value: z.string() })),
});

type Result<T = object> = ({ ok: true } & T) | { ok: false; status: number; error: string };

export type StudyCardView = {
  term: string;
  meaningEn: string;
  meaningKo: string;
  example: string;
  usage?: string;
  saved: boolean;
};

export type PracticeReview = StudyPracticeReview;

export type PracticeResult = {
  score: number;
  total: number;
  evaluationEn: string;
  evaluationKo: string;
  review: PracticeReview[];
};

export type StudyView =
  | {
      status: "none";
      eventId: string;
      title: string;
      topic: string;
      description: string;
      briefPrompt: string;
      canManage: boolean;
    }
  | {
      status: "draft" | "published";
      eventId: string;
      title: string;
      topic: string;
      description: string;
      briefPrompt: string;
      topicKo: string;
      introEn: string;
      introKo: string;
      vocabulary: StudyCardView[];
      idioms: StudyCardView[];
      discussion: StudyDiscussion[];
      quiz: { question: string; options: string[] }[];
      practiceMin: number;
      practiceMax: number;
      result: PracticeResult | null;
      canManage: boolean;
      model: string;
      voicePrompt: string;
      hasOutline: boolean;
    };

function parsePack(content: unknown): StudyPack | null {
  const parsed = studyPackSchema.safeParse(content);
  return parsed.success ? parsed.data : null;
}

function practiceSource(pack: StudyPack): StudyPracticeSource {
  return {
    vocabulary: pack.vocabulary,
    idioms: pack.idioms,
    quiz: pack.quiz,
  };
}

function reviewLegacyQuiz(pack: StudyPack, answers: number[]): PracticeResult {
  const scored = scorePractice(
    pack.quiz.map((item) => item.answerIndex),
    answers,
  );
  const review = pack.quiz.map((item, index) => {
    const chosen = answers[index] ?? -1;
    const given = item.options[chosen] ?? "";
    const answer = item.options[item.answerIndex] ?? "";
    return {
      id: `quiz:${index}`,
      kind: "quiz" as const,
      prompt: item.question,
      given,
      answer,
      correct: given === answer,
      explanationEn: item.explanation.en,
      explanationKo: item.explanation.ko,
      term: item.term,
    };
  });
  const score = scored?.score ?? review.filter((item) => item.correct).length;
  const evaluation = studyPracticeEvaluation(score, pack.quiz.length);
  return {
    score,
    total: pack.quiz.length,
    evaluationEn: evaluation.en,
    evaluationKo: evaluation.ko,
    review,
  };
}

function reviewStoredPractice(
  pack: StudyPack,
  answers: unknown,
  score: number,
): PracticeResult | null {
  const stored = storedPracticeSchema.safeParse(answers);
  if (stored.success) {
    const questions = studyPracticeQuestionsByIds(
      practiceSource(pack),
      stored.data.items.map((item) => item.id),
    );
    const scored = questions
      ? scoreStudyPractice(
          questions,
          stored.data.items.map((item) => item.value),
        )
      : null;
    if (!scored) return null;
    const evaluation = studyPracticeEvaluation(scored.score, questions?.length ?? 0);
    return {
      score: scored.score,
      total: scored.review.length,
      evaluationEn: evaluation.en,
      evaluationKo: evaluation.ko,
      review: scored.review,
    };
  }
  const legacy = z.array(z.number()).safeParse(answers);
  if (legacy.success && legacy.data.length === pack.quiz.length) {
    return reviewLegacyQuiz(pack, legacy.data);
  }
  const evaluation = studyPracticeEvaluation(score, pack.quiz.length);
  return {
    score,
    total: pack.quiz.length,
    evaluationEn: evaluation.en,
    evaluationKo: evaluation.ko,
    review: [],
  };
}

async function goingTo(member: Member, eventId: string): Promise<boolean> {
  const rsvp = await findRsvp(getDb(), eventId, member.userId);
  return rsvp?.status === "going";
}

/** Members see published packs; hosts and cohosts also see drafts. Answer keys stay hidden until answered. */
export async function loadStudy(member: Member, eventId: string): Promise<StudyView | null> {
  const db = getDb();
  const event = await visibleEvent(member, eventId);
  if (!event) return null;
  const canManage = can(member.role, "active", "study.manage");
  if (!canSeeMeetupStudy({ going: await goingTo(member, eventId), canManage })) return null;
  const briefPrompt = hostStudyBriefPrompt({
    title: event.title,
    topic: event.topic,
    description: event.description,
  });
  const row = await findStudyPack(db, member.groupId, eventId);
  const pack = row ? parsePack(row.content) : null;
  if (!row || !pack || (row.status !== "published" && !canManage)) {
    return {
      status: "none",
      eventId,
      title: event.title,
      topic: event.topic,
      description: event.description,
      briefPrompt,
      canManage,
    };
  }

  const [notebook, response] = await Promise.all([
    listNotebook(db, member.userId),
    findQuizResponse(db, eventId, member.userId),
  ]);
  const saved = new Set(notebook.map((entry) => entry.termKey));
  const card = (item: StudyPack["vocabulary"][number] | StudyIdiom): StudyCardView => ({
    term: item.term,
    meaningEn: item.meaning.en,
    meaningKo: item.meaning.ko,
    example: item.example,
    ...("usage" in item ? { usage: item.usage } : {}),
    saved: saved.has(notebookKey(item.term)),
  });
  const bounds = studyPracticeCountBounds(practiceSource(pack));

  return {
    status: row.status === "published" ? "published" : "draft",
    eventId,
    title: event.title,
    topic: row.topic,
    description: event.description,
    briefPrompt,
    topicKo: pack.topicKo,
    introEn: pack.intro.en,
    introKo: pack.intro.ko,
    vocabulary: pack.vocabulary.map(card),
    idioms: pack.idioms.map(card),
    discussion: pack.discussion,
    quiz: pack.quiz.map((item) => ({ question: item.question, options: item.options })),
    practiceMin: bounds.min,
    practiceMax: bounds.max,
    result: response ? reviewStoredPractice(pack, response.answers, response.score) : null,
    canManage,
    model: row.model,
    voicePrompt: row.voicePrompt,
    hasOutline: event.handoutMd.trim().length > 0,
  };
}

function packVoicePrompt(event: EventRow, brief: string): string {
  return voicePrompt({
    title: event.title,
    topic: event.topic.trim() || event.title,
    details: event.handoutMd.trim() || event.description,
    instructions: brief,
    level: "A2 to C1",
    format: event.format === "online" ? "online" : "in_person",
    attendance: null,
  });
}

/** Publish a pack an outside agent wrote. It must pass the same checks as a generated pack. */
export async function importStudyPack(
  member: Member,
  eventId: string,
  content: unknown,
  model = "mcp-agent",
): Promise<Result> {
  const event = await visibleEvent(member, eventId);
  if (!event) return { ok: false, status: 404, error: "This event no longer exists." };
  const parsed = studyPackSchema.safeParse(content);
  if (!parsed.success) {
    const error = parsed.error.issues
      .slice(0, 12)
      .map((issue) => `${issue.path.join(".") || "pack"}: ${issue.message}`)
      .join("\n");
    return { ok: false, status: 400, error };
  }
  const problems = studyPackProblems(parsed.data);
  if (problems.length > 0) return { ok: false, status: 400, error: problems.join("\n") };
  const saved = await savePublishedPack(getDb(), {
    eventId,
    groupId: member.groupId,
    topic: event.topic.trim(),
    content: parsed.data,
    promptId: AGENT_IMPORT_PROMPT_ID,
    model,
    voicePrompt: packVoicePrompt(event, ""),
  });
  if (saved === "missing") return { ok: false, status: 404, error: "This event no longer exists." };
  if (saved === "scored") {
    return {
      ok: false,
      status: 409,
      error: "Members have already practiced this study pack, so it cannot be replaced.",
    };
  }
  return { ok: true };
}

/** Generate (or regenerate) the pack as a draft. Only packs that pass the checks are saved. */
export async function generateStudyPack(
  member: Member,
  eventId: string,
  instructions?: string,
): Promise<Result> {
  const db = getDb();
  const event = await visibleEvent(member, eventId);
  if (!event) return { ok: false, status: 404, error: "This event no longer exists." };
  const brief = instructions?.trim() ?? "";
  if (brief.length > STUDY_INSTRUCTION_MAX) {
    return {
      ok: false,
      status: 400,
      error: `Keep the instructions under ${STUDY_INSTRUCTION_MAX} characters.`,
    };
  }
  if (brief.length > 0 && brief.length < STUDY_INSTRUCTION_MIN) {
    return {
      ok: false,
      status: 400,
      error: "Paste the full instructions from ChatGPT or Claude.",
    };
  }
  const topic = event.topic.trim();
  if (!brief && !topic) {
    return { ok: false, status: 400, error: "Add a conversation topic, or paste instructions." };
  }
  const provider = getGroq();
  if (!provider) {
    return { ok: false, status: 503, error: "Study packs are not available yet." };
  }

  let lastProblems: string[] = [];
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let result;
    try {
      result = await provider.generateStructured({
        tier: "strong",
        promptId: STUDY_PACK_PROMPT_ID,
        system: studyPackSystemPrompt(),
        input: studyPackInput(topic || event.title, {
          description: event.description,
          instructions: brief,
        }),
        schema: studyPackSchema,
        reasoningEffort: "low",
        temperature: attempt === 0 ? 0.4 : 0.8,
      });
    } catch (error) {
      lastProblems = [error instanceof Error ? error.message : "generation failed"];
      continue;
    }
    const problems = studyPackProblems(result.data);
    console.info(
      JSON.stringify({
        job: "study-pack",
        eventId,
        attempt,
        model: result.model,
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
        problems: problems.length,
      }),
    );
    if (problems.length === 0) {
      await saveDraftPack(db, {
        eventId,
        groupId: member.groupId,
        topic,
        content: result.data,
        promptId: STUDY_PACK_PROMPT_ID,
        model: result.model,
        voicePrompt: packVoicePrompt(event, brief),
      });
      return { ok: true };
    }
    lastProblems = problems;
  }
  console.error(JSON.stringify({ job: "study-pack", eventId, problems: lastProblems }));
  return { ok: false, status: 502, error: "Could not make a good study pack. Try again." };
}

export async function publishStudyPack(
  member: Member,
  eventId: string,
  published: boolean,
): Promise<Result> {
  const updated = await setPackPublished(getDb(), member.groupId, eventId, published);
  return updated ? { ok: true } : { ok: false, status: 404, error: "Generate a study pack first." };
}

async function publishedPack(member: Member, eventId: string) {
  const row = await findStudyPack(getDb(), member.groupId, eventId);
  if (!row || row.status !== "published") return null;
  return parsePack(row.content);
}

async function packForPractice(member: Member, eventId: string) {
  const event = await visibleEvent(member, eventId);
  if (!event) return null;
  const canManage = can(member.role, "active", "study.manage");
  const going = await goingTo(member, eventId);
  if (!canSeeMeetupStudy({ going, canManage })) return null;
  const row = await findStudyPack(getDb(), member.groupId, eventId);
  const pack = row ? parsePack(row.content) : null;
  if (!row || !pack) return null;
  if (row.status !== "published" && !canManage) return null;
  return { pack, published: row.status === "published", going };
}

/** Mix match, quiz, and written questions. Answer keys stay on the server. */
export async function startStudyPractice(
  member: Member,
  eventId: string,
  count: number,
): Promise<Result<{ questions: StudyPracticePublicQuestion[] }>> {
  const loaded = await packForPractice(member, eventId);
  if (!loaded) return { ok: false, status: 404, error: "This study pack is not available." };
  const questions = pickStudyPractice(practiceSource(loaded.pack), count);
  if (!questions) {
    return { ok: false, status: 400, error: "Choose how many questions to practice." };
  }
  return { ok: true, questions: questions.map(publicStudyPracticeQuestion) };
}

/** Score a mixed practice session. Missed words go to the notebook. */
export async function submitStudyPractice(
  member: Member,
  eventId: string,
  answers: { id: string; value: string }[],
): Promise<Result<PracticeResult>> {
  const loaded = await packForPractice(member, eventId);
  if (!loaded) return { ok: false, status: 404, error: "This study pack is not available." };
  const pack = loaded.pack;
  const questions = studyPracticeQuestionsByIds(
    practiceSource(pack),
    answers.map((item) => item.id),
  );
  const scored = questions
    ? scoreStudyPractice(
        questions,
        answers.map((item) => item.value),
      )
    : null;
  if (!questions || !scored) return { ok: false, status: 400, error: "Answer every question." };
  if (loaded.published && loaded.going) {
    const previous = await findQuizResponse(getDb(), eventId, member.userId);
    await saveQuizResponse(getDb(), {
      eventId,
      userId: member.userId,
      answers: { items: answers },
      score: scored.score,
    });
    if (!previous) {
      const current = await readMemberLevel(member.userId);
      await saveMemberLevel(
        member.userId,
        adjustLevelFromScore(current, scored.score, questions.length),
      );
    }
    const missed = scored.review.flatMap((item) => {
      if (item.correct) return [];
      const card = findCard([...pack.vocabulary, ...pack.idioms], item.term);
      const draft = card ? entryFromCard(card) : null;
      return draft ? [draft] : [];
    });
    await rememberMisses(member.userId, missed);
  }
  const evaluation = studyPracticeEvaluation(scored.score, questions.length);
  return {
    ok: true,
    score: scored.score,
    total: questions.length,
    evaluationEn: evaluation.en,
    evaluationKo: evaluation.ko,
    review: scored.review,
  };
}

/** Score the old multiple-choice quiz; missed words and idioms go to the notebook. */
export async function submitStudyQuiz(
  member: Member,
  eventId: string,
  answers: number[],
): Promise<Result> {
  if (!(await visibleEvent(member, eventId)) || !(await goingTo(member, eventId))) {
    return { ok: false, status: 404, error: "This study pack is not available." };
  }
  const pack = await publishedPack(member, eventId);
  if (!pack) return { ok: false, status: 404, error: "This study pack is not available." };
  const scored = scorePractice(
    pack.quiz.map((item) => item.answerIndex),
    answers,
  );
  if (!scored) return { ok: false, status: 400, error: "Answer every question." };
  const previous = await findQuizResponse(getDb(), eventId, member.userId);
  await saveQuizResponse(getDb(), {
    eventId,
    userId: member.userId,
    answers,
    score: scored.score,
  });
  if (!previous) {
    const current = await readMemberLevel(member.userId);
    await saveMemberLevel(
      member.userId,
      adjustLevelFromScore(current, scored.score, pack.quiz.length),
    );
  }
  await rememberMisses(
    member.userId,
    scored.correct.flatMap((ok, index) => {
      if (ok) return [];
      const term = pack.quiz[index]?.term;
      const card = term ? findCard([...pack.vocabulary, ...pack.idioms], term) : null;
      const draft = card ? entryFromCard(card) : null;
      return draft ? [draft] : [];
    }),
  );
  return { ok: true };
}

export async function saveStudyCard(
  member: Member,
  eventId: string,
  term: string,
): Promise<Result> {
  if (!(await visibleEvent(member, eventId)) || !(await goingTo(member, eventId))) {
    return { ok: false, status: 404, error: "This study pack is not available." };
  }
  const pack = await publishedPack(member, eventId);
  if (!pack) return { ok: false, status: 404, error: "This study pack is not available." };
  const card = findCard([...pack.vocabulary, ...pack.idioms], term);
  const draft = card ? entryFromCard(card) : null;
  if (!draft) return { ok: false, status: 404, error: "That card is not in this pack." };
  await rememberMisses(member.userId, [draft]);
  return { ok: true };
}

/** Whether to show a study link: published packs for people going, any pack or none for hosts. */
export async function studyLink(
  member: Member,
  eventId: string,
): Promise<"study" | "prepare" | null> {
  const canManage = can(member.role, "active", "study.manage");
  const going = await goingTo(member, eventId);
  if (!canSeeMeetupStudy({ going, canManage })) return null;
  const row = await findStudyPack(getDb(), member.groupId, eventId);
  if (row?.status === "published" && going) return "study";
  return canManage ? "prepare" : null;
}
