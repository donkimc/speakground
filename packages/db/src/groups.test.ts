import { describe, expect, it } from "vitest";

import {
  createMembership,
  findMembershipForUser,
  listMembers,
  reviewApplication,
  updateMember,
} from "./groups";
import { groups } from "./schema";
import { addUser, createTestDb } from "./test-db";

async function setup() {
  const db = await createTestDb();
  await db.insert(groups).values({ id: "other", name: "Other group" });
  for (const id of ["host", "ann", "bo"]) await addUser(db, id);
  await createMembership(db, {
    groupId: "main",
    userId: "ann",
    status: "pending",
    joinAnswers: [],
  });
  await createMembership(db, { groupId: "other", userId: "bo", status: "active", joinAnswers: [] });
  return db;
}

describe("group membership", () => {
  it("lists only the group's own members", async () => {
    const db = await setup();
    expect((await listMembers(db, "main", ["pending", "active"])).map((m) => m.userId)).toEqual([
      "ann",
    ]);
  });

  it("reviews a pending application once", async () => {
    const db = await setup();
    const review = {
      groupId: "main",
      userId: "ann",
      reviewerId: "host",
      status: "active" as const,
    };
    expect(await reviewApplication(db, review)).toBe(true);
    expect(await reviewApplication(db, { ...review, status: "declined" })).toBe(false);
    expect((await findMembershipForUser(db, "ann"))?.status).toBe("active");
  });

  it("can't review or change members of another group", async () => {
    const db = await setup();
    expect(
      await reviewApplication(db, {
        groupId: "main",
        userId: "bo",
        reviewerId: "host",
        status: "active",
      }),
    ).toBe(false);
    expect(await updateMember(db, { groupId: "main", userId: "bo", status: "banned" })).toBe(false);
    expect((await findMembershipForUser(db, "bo"))?.status).toBe("active");
  });

  it("does not reset an existing membership", async () => {
    const db = await setup();
    await createMembership(db, {
      groupId: "main",
      userId: "ann",
      status: "active",
      joinAnswers: [],
    });
    expect((await findMembershipForUser(db, "ann"))?.status).toBe("pending");
  });
});
