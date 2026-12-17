import { type JoinMode, type JoinQuestion } from "@fluentloop/core";
import {
  findGroupForInvite,
  findPrimaryGroup,
  type GroupRow,
  listJoinQuestions,
} from "@fluentloop/db";

import { getDb } from "./db";

export type JoinForm = {
  groupId: string;
  groupName: string;
  joinMode: JoinMode;
  questions: JoinQuestion[];
};

/** The group a new person joins: the one behind their invite, or the app's group. */
export async function groupForNewMember(inviteCode: string | null): Promise<GroupRow | null> {
  const db = getDb();
  const invited = inviteCode ? await findGroupForInvite(db, inviteCode) : null;
  return invited ?? findPrimaryGroup(db);
}

/** Join questions are only asked when a host approves new members. */
export async function loadJoinForm(inviteCode: string | null): Promise<JoinForm | null> {
  const group = await groupForNewMember(inviteCode);
  if (!group) return null;
  const joinMode: JoinMode = group.joinMode === "approval" ? "approval" : "invite";
  const questions =
    joinMode === "approval"
      ? (await listJoinQuestions(getDb(), group.id)).map((row) => ({
          id: row.id,
          text: row.text,
          required: row.required,
        }))
      : [];
  return { groupId: group.id, groupName: group.name, joinMode, questions };
}
