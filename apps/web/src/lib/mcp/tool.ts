import { type AgentTool, canUseAgentScope, canUseAgentTool } from "@fluentloop/core";
import { finishAgentAction, startAgentAction } from "@fluentloop/db";
import { z } from "zod";

import type { Agent } from "../agent-auth";
import { getDb } from "../db";
import type { Member } from "../member";

export type ToolContext = {
  member: Member;
  tokenId: string;
  /** Absolute site link for a path such as `/events/123`. */
  link: (path: string) => string;
  now: Date;
};

export type ToolOutput = Record<string, unknown>;

export type ToolOutcome =
  { ok: true; data: ToolOutput; targetId?: string | null } | { ok: false; error: string };

type Shape = z.ZodRawShape;

export type McpTool = {
  name: AgentTool;
  description: string;
  write: boolean;
  input: z.ZodObject;
  run: (context: ToolContext, input: unknown) => Promise<ToolOutcome>;
};

const requestId = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .optional()
  .describe(
    "Optional unique id for this action. Sending the same id again returns the first result and does not repeat the action.",
  );

export function readTool<S extends Shape>(spec: {
  name: AgentTool;
  description: string;
  input: S;
  run: (context: ToolContext, input: z.output<z.ZodObject<S>>) => Promise<ToolOutcome>;
}): McpTool {
  const input = z.strictObject(spec.input) as unknown as z.ZodObject<S>;
  return {
    name: spec.name,
    description: spec.description,
    write: false,
    input,
    run: (context, value) => spec.run(context, value as z.output<z.ZodObject<S>>),
  };
}

export function writeTool<S extends Shape>(spec: {
  name: AgentTool;
  description: string;
  input: S;
  run: (context: ToolContext, input: z.output<z.ZodObject<S>>) => Promise<ToolOutcome>;
}): McpTool {
  const input = z.strictObject({ ...spec.input, requestId });
  return {
    name: spec.name,
    description: spec.description,
    write: true,
    input,
    run: (context, value) => spec.run(context, value as z.output<z.ZodObject<S>>),
  };
}

export function done(data: ToolOutput, targetId?: string | null): ToolOutcome {
  return { ok: true, data, targetId };
}

export function fail(error: string): ToolOutcome {
  return { ok: false, error };
}

export function zodProblems(error: z.ZodError): string {
  return error.issues
    .slice(0, 12)
    .map((issue) => {
      const path = issue.path.join(".");
      return path ? `${path}: ${issue.message}` : issue.message;
    })
    .join("\n");
}

async function safely(tool: McpTool, context: ToolContext, input: unknown): Promise<ToolOutcome> {
  try {
    return await tool.run(context, input);
  } catch (error) {
    console.error(
      JSON.stringify({
        job: "mcp",
        tool: tool.name,
        error: error instanceof Error ? error.message : "unknown",
      }),
    );
    return fail("SpeakGround could not finish this. Try again.");
  }
}

/** Run one tool call: scope check, input check, and for writes, logging and retry safety. */
export async function callTool(
  agent: Agent,
  tool: McpTool,
  raw: unknown,
  options: { origin: string; now?: Date },
): Promise<ToolOutcome> {
  const { member } = agent;
  if (!canUseAgentTool(agent.scope, tool.name) || !canUseAgentScope(agent.scope, member.groupId)) {
    return fail("This token cannot use that tool.");
  }
  const parsed = tool.input.safeParse(raw ?? {});
  if (!parsed.success) return fail(zodProblems(parsed.error));

  const context: ToolContext = {
    member,
    tokenId: agent.tokenId,
    link: (path) => new URL(path, options.origin).toString(),
    now: options.now ?? new Date(),
  };
  if (!tool.write) return safely(tool, context, parsed.data);

  const db = getDb();
  const id = crypto.randomUUID();
  const key = typeof parsed.data.requestId === "string" ? parsed.data.requestId : null;
  const started = await startAgentAction(db, {
    id,
    tokenId: agent.tokenId,
    groupId: member.groupId,
    tool: tool.name,
    requestId: key,
  });
  if (!started.started) {
    const earlier = started.existing;
    if (earlier && earlier.tool !== tool.name) {
      return fail(`This requestId was already used for ${earlier.tool}. Use a new one.`);
    }
    if (earlier?.status === "ok" && earlier.result && typeof earlier.result === "object") {
      return done(earlier.result as ToolOutput, earlier.targetId);
    }
    return fail("This requestId is still being handled. Check the result before trying again.");
  }

  const outcome = await safely(tool, context, parsed.data);
  await finishAgentAction(
    db,
    id,
    outcome.ok
      ? { status: "ok", targetId: outcome.targetId ?? null, result: outcome.data }
      : { status: "error" },
  );
  return outcome;
}
