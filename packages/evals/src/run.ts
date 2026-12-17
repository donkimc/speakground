import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { conversationReviewSchema, studyPackSchema, talkStudySchema } from "@fluentloop/ai";

import { runChecks } from "./checks";
import { conversationReviewProblems } from "./conversation-review";
import { studyPackProblems } from "./study-pack";
import { talkStudyProblems } from "./talk-study";

/**
 * Runs the deterministic checks over every gold item in ../gold.
 * `study-pack-*.json` files hold one whole meetup study pack each.
 * `conversation-review-*.json` files hold a transcript plus one group review.
 * `talk-study-*.json` files hold pasted voice feedback plus one study note.
 * Exits non-zero if any item fails, so CI blocks the change.
 */
const goldDir = fileURLToPath(new URL("../gold", import.meta.url));

let total = 0;
let failures = 0;

for (const file of readdirSync(goldDir).filter((f) => f.endsWith(".json"))) {
  const raw: unknown = JSON.parse(readFileSync(join(goldDir, file), "utf8"));
  if (file.startsWith("study-pack-")) {
    total += 1;
    const parsed = studyPackSchema.safeParse(raw);
    const problems = parsed.success
      ? studyPackProblems(parsed.data)
      : [`E1 schema: ${parsed.error.issues[0]?.message ?? "invalid"}`];
    if (problems.length > 0) {
      failures += 1;
      for (const problem of problems) console.error(`FAIL ${file} ${problem}`);
    }
    continue;
  }
  if (file.startsWith("conversation-review-")) {
    total += 1;
    const gold = raw as { transcript?: unknown; review?: unknown };
    const parsed = conversationReviewSchema.safeParse(gold.review);
    const problems = parsed.success
      ? conversationReviewProblems(parsed.data, String(gold.transcript ?? ""))
      : [`E1 schema: ${parsed.error.issues[0]?.message ?? "invalid"}`];
    if (problems.length > 0) {
      failures += 1;
      for (const problem of problems) console.error(`FAIL ${file} ${problem}`);
    }
    continue;
  }
  if (file.startsWith("talk-study-")) {
    total += 1;
    const gold = raw as { study?: unknown };
    const parsed = talkStudySchema.safeParse(gold.study);
    const problems = parsed.success
      ? talkStudyProblems(parsed.data)
      : [`E1 schema: ${parsed.error.issues[0]?.message ?? "invalid"}`];
    if (problems.length > 0) {
      failures += 1;
      for (const problem of problems) console.error(`FAIL ${file} ${problem}`);
    }
    continue;
  }
  const items = raw as unknown[];
  items.forEach((raw, index) => {
    total += 1;
    const failedChecks = runChecks(raw).filter((r) => !r.passed);
    if (failedChecks.length > 0) {
      failures += 1;
      for (const f of failedChecks) {
        console.error(`FAIL ${file}#${index} ${f.check}${f.detail ? `: ${f.detail}` : ""}`);
      }
    }
  });
}

console.info(`evals: ${total - failures}/${total} gold items passed`);
if (failures > 0 || total === 0) process.exit(1);
