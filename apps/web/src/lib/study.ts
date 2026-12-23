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
  can,
  canSeeMeetupStudy,
  entriesFromQuizMisses,
  entryFromCard,
  findCard,
  hostStudyBriefPrompt,
  notebookKey,
  scorePractice,
  STUDY_INSTRUCTION_MAX,
  STUDY_INSTRUCTION_MIN,
  STUDY_QUIZ_COUNT,
  voicePrompt,
} from "@fluentloop/core";
import {
  findQuizResponse,
  findRsvp,
  findStudyPack,
  listNotebook,
  saveDraftPack,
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

type Result<T = object> = ({ ok: true } & T) | { ok: false; status: number; error: string };

export type StudyCardView = {
  term: string;
  meaningEn: string;
  meaningKo: string;
  example: string;
  usage?: string;
  saved: boolean;
};

export type QuizReview = {
  question: string;
  options: string[];
  answerIndex: number;
  chosen: number;
  explanationEn: string;
  explanationKo: string;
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
      result: { score: number; total: number; review: QuizReview[] } | null;
      canManage: boolean;
      model: string;
      voicePrompt: string;
      hasOutline: boolean;
    };

function parsePack(content: unknown): StudyPack | null {
  const parsed = studyPackSchema.safeParse(content);
  return parsed.success ? parsed.data : null;
}

function review(pack: StudyPack, answers: number[]): QuizReview[] {
  return pack.quiz.map((item, index) => ({
    question: item.question,
    options: item.options,
    answerIndex: item.answerIndex,
    chosen: answers[index] ?? -1,
    explanationEn: item.explanation.en,
    explanationKo: item.explanation.ko,
  }));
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
  const answers = response ? z.array(z.number()).catch([]).parse(response.answers) : null;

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
    result:
      response && answers
        ? { score: response.score, total: pack.quiz.length, review: review(pack, answers) }
        : null,
    canManage,
    model: row.model,
    voicePrompt: row.voicePrompt,
    hasOutline: event.handoutMd.trim().length > 0,
  };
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
      const notes = event.handoutMd.trim() || event.description;
      await saveDraftPack(db, {
        eventId,
        groupId: member.groupId,
        topic,
        content: result.data,
        promptId: STUDY_PACK_PROMPT_ID,
        model: result.model,
        voicePrompt: voicePrompt({
          title: event.title,
          topic: topic || event.title,
          details: notes,
          instructions: brief,
          level: "A2 to C1",
          format: event.format === "online" ? "online" : "in_person",
          attendance: null,
        }),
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

/** Score the quiz once; missed words and idioms go to the notebook. */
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
  const saved = await saveQuizResponse(getDb(), {
    eventId,
    userId: member.userId,
    answers,
    score: scored.score,
  });
  if (!saved) return { ok: false, status: 409, error: "You already took this quiz." };
  const current = await readMemberLevel(member.userId);
  await saveMemberLevel(
    member.userId,
    adjustLevelFromScore(current, scored.score, pack.quiz.length),
  );
  await rememberMisses(
    member.userId,
    entriesFromQuizMisses(pack.quiz, scored.correct, [...pack.vocabulary, ...pack.idioms]),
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
