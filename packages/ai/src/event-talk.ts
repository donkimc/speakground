import { z } from "zod";

import { loadPrompt } from "./prompts";

export const EVENT_TALK_PROMPT_ID = "event-talk@1";

export const eventTalkSchema = z.object({
  reply: z.string().min(1).max(800),
});

export type EventTalkReply = z.infer<typeof eventTalkSchema>;

export function eventTalkSystemPrompt(): string {
  return loadPrompt(EVENT_TALK_PROMPT_ID);
}
