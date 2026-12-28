import {
  PRACTICE_SET_PROMPT_ID,
  practiceSetInput,
  practiceSetSchema,
  practiceSetSystemPrompt,
} from "@fluentloop/ai";
import {
  AGENT_IMPORT_PROMPT_ID,
  agentPracticeDate,
  agentPracticeWrite,
  LEVEL_BANDS,
  missingPracticeLevels,
  practiceFocus,
  practiceSourceLabel,
  topicForDate,
} from "@fluentloop/core";
import { findDailySet, importDailySet, listDailySetsForDate } from "@fluentloop/db";
import { practiceSetProblems } from "@fluentloop/evals";
import { z } from "zod";

import { getDb } from "../db";
import { done, fail, type McpTool, readTool, writeTool, zodProblems } from "./tool";

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2027-01-31.")
  .optional()
  .describe("Korea date as YYYY-MM-DD, from today to 7 days ahead. Defaults to tomorrow.");
const level = z.enum(LEVEL_BANDS);

const todayTaken = (band: string) =>
  fail(`Today's ${band} practice set already exists and cannot be replaced.`);

export const practiceTools: McpTool[] = [
  readTool({
    name: "get_daily_practice_status",
    description: "Show which levels already have a daily practice set for a date.",
    input: { date },
    run: async ({ now }, input) => {
      const day = agentPracticeDate(input.date, now);
      if (!day.ok) return fail(day.error);
      const rows = await listDailySetsForDate(getDb(), day.date);
      const byLevel = new Map(rows.map((row) => [row.level, row]));
      return done({
        date: day.date,
        topic: topicForDate(day.date),
        missing: missingPracticeLevels(rows.map((row) => row.level)),
        levels: LEVEL_BANDS.map((band) => {
          const row = byLevel.get(band);
          return {
            level: band,
            ready: Boolean(row),
            source: row ? practiceSourceLabel(row.promptId) : null,
            model: row?.model ?? null,
            canPublish: agentPracticeWrite({ today: day.today, exists: Boolean(row) }) !== "refuse",
          };
        }),
      });
    },
  }),

  readTool({
    name: "get_daily_practice_spec",
    description:
      "Get the topic, grammar and vocabulary focus, instructions, and JSON Schema for one daily practice set.",
    input: { date, level },
    run: async ({ now }, input) => {
      const day = agentPracticeDate(input.date, now);
      if (!day.ok) return fail(day.error);
      const topic = topicForDate(day.date);
      const focus = practiceFocus(input.level, topic, day.date);
      return done({
        date: day.date,
        level: input.level,
        topic,
        focus: focus.map((node) => ({
          skill: node.skill,
          title: node.title,
          summary: node.summary,
          headwords: node.headwords,
        })),
        promptId: PRACTICE_SET_PROMPT_ID,
        instructions: practiceSetSystemPrompt(),
        input: JSON.parse(practiceSetInput(input.level, topic, focus, day.date)) as unknown,
        schema: z.toJSONSchema(practiceSetSchema, { io: "input" }),
      });
    },
  }),

  writeTool({
    name: "publish_daily_practice",
    description:
      "Save a finished daily practice set for one level. A future set can be replaced; today's set can only be added when missing.",
    input: {
      date,
      level,
      set: practiceSetSchema,
      model: z
        .string()
        .trim()
        .min(1)
        .max(80)
        .optional()
        .describe("Name of the model that wrote it."),
    },
    run: async ({ now }, input) => {
      const day = agentPracticeDate(input.date, now);
      if (!day.ok) return fail(day.error);
      const parsed = practiceSetSchema.safeParse(input.set);
      if (!parsed.success) return fail(zodProblems(parsed.error));
      const { items, writing } = parsed.data;
      const problems = practiceSetProblems(input.level, items, writing);
      if (problems.length > 0) return fail(problems.join("\n"));

      const db = getDb();
      const existing = await findDailySet(db, input.level, day.date);
      const action = agentPracticeWrite({ today: day.today, exists: existing !== null });
      if (action === "refuse") return todayTaken(input.level);
      const topic = topicForDate(day.date);
      const id = await importDailySet(
        db,
        {
          id: crypto.randomUUID(),
          level: input.level,
          topic,
          practiceDate: day.date,
          items,
          writing,
          promptId: AGENT_IMPORT_PROMPT_ID,
          model: input.model ?? "mcp-agent",
        },
        !day.today,
      );
      if (!id) return todayTaken(input.level);
      return done(
        { id, date: day.date, level: input.level, topic, replaced: action === "replace" },
        id,
      );
    },
  }),
];
