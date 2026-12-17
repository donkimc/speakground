import { NextResponse } from "next/server";

import { requireLearner } from "@/lib/learner";
import { retakePlacement } from "@/lib/placement";

export async function POST() {
  const learner = await requireLearner();
  if (learner instanceof NextResponse) return learner;

  try {
    return NextResponse.json(await retakePlacement(learner.userId));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not start a new test.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
