import { cleanComment, formatChatTime } from "@fluentloop/core";
import { insertEventComment, listEventComments } from "@fluentloop/db";
import { NextResponse } from "next/server";
import { z } from "zod";

import { getDb } from "@/lib/db";
import { visibleEvent } from "@/lib/events";
import { requireMember } from "@/lib/member";

const bodySchema = z.object({ body: z.string() });

type Context = { params: Promise<{ id: string }> };

function commentView(row: Awaited<ReturnType<typeof listEventComments>>[number]) {
  return {
    id: row.id,
    body: row.body,
    author: row.authorDisplayName?.trim() || row.authorName || "Deleted member",
    time: formatChatTime(row.createdAt, new Date()),
  };
}

export async function GET(_request: Request, { params }: Context) {
  try {
    const member = await requireMember();
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const event = await visibleEvent(member, id);
    if (!event) return NextResponse.json({ error: "Meetup not found." }, { status: 404 });
    const rows = await listEventComments(getDb(), member.groupId, id);
    return NextResponse.json({ comments: rows.map(commentView) });
  } catch (error) {
    console.error("[events]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not load comments." }, { status: 503 });
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const member = await requireMember();
    if (member instanceof NextResponse) return member;
    const { id } = await params;
    const event = await visibleEvent(member, id);
    if (!event) return NextResponse.json({ error: "Meetup not found." }, { status: 404 });

    let json: unknown;
    try {
      json = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Write a comment first." }, { status: 400 });
    }
    const clean = cleanComment(parsed.data.body);
    if (!clean.ok) return NextResponse.json({ error: clean.error }, { status: 400 });

    const commentId = crypto.randomUUID();
    await insertEventComment(getDb(), {
      id: commentId,
      groupId: member.groupId,
      eventId: id,
      authorId: member.userId,
      body: clean.body,
    });
    return NextResponse.json({
      comment: {
        id: commentId,
        body: clean.body,
        author: member.displayName,
        time: formatChatTime(new Date(), new Date()),
      },
    });
  } catch (error) {
    console.error("[events]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not save the comment." }, { status: 503 });
  }
}
