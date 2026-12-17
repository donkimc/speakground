import { resumeAfter } from "@fluentloop/core";
import { type ChatMessage, type ChatNotice, listMessagesAfter } from "@fluentloop/db";
import { NextResponse } from "next/server";

import { roomAccess, stillInRoom } from "@/lib/chat";
import { getChatHub } from "@/lib/chat-hub";
import { getDb } from "@/lib/db";
import { requireMember } from "@/lib/member";

export const dynamic = "force-dynamic";

/** Keeps proxies from closing an idle stream, and re-checks membership. */
const HEARTBEAT_MS = 25_000;

/**
 * Server-Sent Events for one chat room. Sends messages after the client's last id
 * (`Last-Event-ID` on reconnect, or `?after=`), then live messages and deletions.
 */
export async function GET(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  const member = await requireMember("chat.use");
  if (member instanceof NextResponse) return member;
  const { roomId } = await params;
  if (!(await roomAccess(member, roomId))) {
    return NextResponse.json({ error: "You are not in this chat." }, { status: 404 });
  }

  const after = resumeAfter(
    request.headers.get("last-event-id"),
    new URL(request.url).searchParams.get("after"),
  );
  const encoder = new TextEncoder();
  let stop = () => {};

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      let lastSent = after;
      let backlogSent = false;
      const queued: ChatNotice[] = [];
      let unsubscribe = () => {};

      const write = (text: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          stop();
        }
      };
      const sendMessage = (message: ChatMessage) => {
        lastSent = Math.max(lastSent, message.id);
        write(`id: ${message.id}\nevent: message\ndata: ${JSON.stringify(message)}\n\n`);
      };
      const deliver = (notice: ChatNotice) => {
        if (notice.type === "message") {
          if (notice.message.id <= lastSent) return;
          sendMessage(notice.message);
        } else {
          write(`event: delete\ndata: ${JSON.stringify({ id: notice.id })}\n\n`);
        }
      };

      const heartbeat = setInterval(() => {
        write(": ping\n\n");
        stillInRoom(member, roomId)
          .then((allowed) => {
            if (!allowed) stop();
          })
          .catch(() => {});
      }, HEARTBEAT_MS);

      stop = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Already closed by the client.
        }
      };
      request.signal.addEventListener("abort", stop);

      write("retry: 3000\n\n");
      try {
        // Subscribe before reading the backlog so nothing sent in between is lost.
        const off = await getChatHub().subscribe(roomId, (notice) => {
          if (backlogSent) deliver(notice);
          else queued.push(notice);
        });
        // The client may have left while we were subscribing.
        if (closed) {
          off();
          return;
        }
        unsubscribe = off;
        if (after > 0) {
          for (const message of await listMessagesAfter(getDb(), roomId, after)) {
            sendMessage(message);
          }
        }
      } catch (error) {
        console.error("[chat]", error instanceof Error ? error.message : error);
        stop();
        return;
      }
      backlogSent = true;
      for (const notice of queued.splice(0)) deliver(notice);
    },
    cancel() {
      stop();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
