import { describe, expect, it, vi } from "vitest";

import { createChatHub } from "./chat-hub";

function fakeListen() {
  let deliver: (payload: string) => void = () => {};
  const listen = vi.fn(async (_channel: string, onNotify: (payload: string) => void) => {
    deliver = onNotify;
  });
  return { listen, send: (notice: unknown) => deliver(JSON.stringify(notice)) };
}

const message = {
  id: 1,
  roomId: "r1",
  userId: "u",
  author: "Ann",
  body: "hi",
  createdAt: "2026-12-14T00:00:00.000Z",
};

describe("chat hub", () => {
  it("delivers notices only to the room's subscribers", async () => {
    const { listen, send } = fakeListen();
    const hub = createChatHub(listen);
    const inRoom = vi.fn();
    const elsewhere = vi.fn();
    await hub.subscribe("r1", inRoom);
    await hub.subscribe("r2", elsewhere);

    send({ type: "message", roomId: "r1", message });
    expect(inRoom).toHaveBeenCalledWith({ type: "message", roomId: "r1", message });
    expect(elsewhere).not.toHaveBeenCalled();
    expect(listen).toHaveBeenCalledTimes(1);
  });

  it("stops delivering after unsubscribe", async () => {
    const { listen, send } = fakeListen();
    const hub = createChatHub(listen);
    const subscriber = vi.fn();
    const stop = await hub.subscribe("r1", subscriber);
    stop();
    send({ type: "delete", roomId: "r1", id: 1 });
    expect(subscriber).not.toHaveBeenCalled();
    expect(hub.subscriberCount("r1")).toBe(0);
  });

  it("ignores malformed payloads", async () => {
    const { listen, send } = fakeListen();
    const hub = createChatHub(listen);
    const subscriber = vi.fn();
    await hub.subscribe("r1", subscriber);
    vi.spyOn(console, "error").mockImplementation(() => {});
    send({ type: "message", roomId: "r1" });
    expect(subscriber).not.toHaveBeenCalled();
  });

  it("retries listening after a failure", async () => {
    const listen = vi
      .fn()
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValueOnce(undefined);
    const hub = createChatHub(listen);
    await expect(hub.subscribe("r1", vi.fn())).rejects.toThrow("down");
    await hub.subscribe("r1", vi.fn());
    expect(listen).toHaveBeenCalledTimes(2);
  });
});
