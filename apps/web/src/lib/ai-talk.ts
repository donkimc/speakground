import {
  EVENT_TALK_PROMPT_ID,
  eventTalkSchema,
  eventTalkSystemPrompt,
  studyPackSchema,
} from "@fluentloop/ai";
import {
  aiTalkRateLimited,
  canUseAiTalk,
  CHAT_RATE_WINDOW_MS,
  cleanMessage,
  eventTalkInput,
  formatEventTime,
  talkNotes,
} from "@fluentloop/core";
import {
  countAiUserMessagesSince,
  findRsvp,
  findStudyPack,
  insertAiMessages,
  listAiMessages,
  listAiTalkEvents,
} from "@fluentloop/db";

import { getDb } from "./db";
import { visibleEvent } from "./events";
import { getGroq } from "./groq";
import { readMemberLevel } from "./level";
import type { Member } from "./member";

export type AiTalkLink = {
  eventId: string;
  title: string;
  topic: string;
  when: string;
};

export type AiTalkMessage = {
  id: string;
  role: "user" | "assistant";
  body: string;
  createdAt: string;
};

type Result<T = object> = ({ ok: true } & T) | { ok: false; status: number; error: string };

const CLOSED = "This chat opens after you are going and the study pack has been created.";

function notesFor(content: unknown, fallback: string): string {
  const parsed = studyPackSchema.safeParse(content);
  if (!parsed.success) return fallback;
  const pack = parsed.data;
  return talkNotes({
    intro: pack.intro.en,
    terms: [...pack.vocabulary, ...pack.idioms].map((item) => ({
      term: item.term,
      example: item.example,
    })),
    questions: pack.discussion.map((item) => item.question),
  });
}

async function talkAccess(member: Member, eventId: string) {
  const db = getDb();
  const event = await visibleEvent(member, eventId);
  if (!event) return null;
  const [rsvp, pack] = await Promise.all([
    findRsvp(db, eventId, member.userId),
    findStudyPack(db, member.groupId, eventId),
  ]);
  if (!canUseAiTalk({ going: rsvp?.status === "going", packCreated: pack !== null })) return null;
  return { event, pack };
}

/** Topic chats for meetups this person is going to, after a study pack exists. */
export async function listAiTalks(member: Member): Promise<AiTalkLink[]> {
  const rows = await listAiTalkEvents(getDb(), member.groupId, member.userId);
  const links: AiTalkLink[] = [];
  for (const row of rows) {
    if (!(await visibleEvent(member, row.eventId))) continue;
    links.push({
      eventId: row.eventId,
      title: row.title,
      topic: row.topic,
      when: formatEventTime(row.startsAt),
    });
  }
  return links;
}

export async function loadAiTalk(
  member: Member,
  eventId: string,
): Promise<{ title: string; topic: string; messages: AiTalkMessage[] } | null> {
  const access = await talkAccess(member, eventId);
  if (!access) return null;
  const messages = await listAiMessages(getDb(), eventId, member.userId);
  return {
    title: access.event.title,
    topic: access.event.topic || access.event.title,
    messages: messages.map((message) => ({
      id: message.id,
      role: message.role === "assistant" ? "assistant" : "user",
      body: message.body,
      createdAt: message.createdAt.toISOString(),
    })),
  };
}

/** One learner turn. The model asks the next topic question, and corrects awkward English. */
export async function sendAiTalk(
  member: Member,
  eventId: string,
  text: string,
): Promise<Result<{ reply: string }>> {
  const cleaned = cleanMessage(text);
  if (!cleaned.ok) return { ok: false, status: 400, error: cleaned.error };
  const access = await talkAccess(member, eventId);
  if (!access || !access.pack) return { ok: false, status: 403, error: CLOSED };
  const db = getDb();
  const sent = await countAiUserMessagesSince(
    db,
    eventId,
    member.userId,
    new Date(Date.now() - CHAT_RATE_WINDOW_MS),
  );
  if (aiTalkRateLimited(sent)) {
    return { ok: false, status: 429, error: "Wait a moment, then send another message." };
  }
  const provider = getGroq();
  if (!provider) return { ok: false, status: 503, error: "AI chat is not available right now." };

  const [history, level] = await Promise.all([
    listAiMessages(db, eventId, member.userId),
    readMemberLevel(member.userId),
  ]);
  let reply = "";
  try {
    const result = await provider.generateStructured({
      tier: "fast",
      promptId: EVENT_TALK_PROMPT_ID,
      system: eventTalkSystemPrompt(),
      input: eventTalkInput({
        title: access.event.title,
        topic: access.pack.topic || access.event.topic || access.event.title,
        level,
        notes: notesFor(access.pack.content, access.event.description),
        history: history.map((message) => ({
          role: message.role === "assistant" ? "assistant" : "user",
          body: message.body,
        })),
        message: cleaned.body,
      }),
      schema: eventTalkSchema,
      reasoningEffort: "low",
      temperature: 0.4,
    });
    reply = result.data.reply.trim();
    console.info(
      JSON.stringify({
        job: "event-talk",
        eventId,
        model: result.model,
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
      }),
    );
  } catch (error) {
    console.error("[event-talk]", error instanceof Error ? error.message : error);
    return { ok: false, status: 503, error: "The AI did not answer. Try again." };
  }
  if (!reply) return { ok: false, status: 503, error: "The AI did not answer. Try again." };

  const now = new Date();
  await insertAiMessages(db, [
    {
      id: crypto.randomUUID(),
      groupId: member.groupId,
      eventId,
      userId: member.userId,
      role: "user",
      body: cleaned.body,
      createdAt: now,
    },
    {
      id: crypto.randomUUID(),
      groupId: member.groupId,
      eventId,
      userId: member.userId,
      role: "assistant",
      body: reply,
      createdAt: new Date(now.getTime() + 1),
    },
  ]);
  return { ok: true, reply };
}
