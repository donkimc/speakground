import { expect, it, vi } from "vitest";

import { createTestDb } from "../../../../packages/db/src/test-db";
import { getAuth } from "./auth";
import { getDb } from "./db";

vi.mock("./db", () => ({ getDb: vi.fn() }));

it("requires a fresh emailed code for each sign-in and revokes the session on logout", async () => {
  const origin = "http://localhost:3000";
  vi.stubEnv("DATABASE_URL", "postgres://unused");
  vi.stubEnv("BETTER_AUTH_URL", origin);
  vi.stubEnv("BETTER_AUTH_SECRET", crypto.randomUUID());
  vi.stubEnv("RESEND_API_KEY", "test");
  vi.mocked(getDb).mockReturnValue(await createTestDb());
  let code = "";
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url, init: RequestInit) => {
      const message = JSON.parse(String(init.body)) as { text: string };
      code = message.text.match(/\b\d{6}\b/)?.[0] ?? "";
      return Response.json({ id: "test-message" });
    }),
  );
  try {
    const auth = getAuth();
    const email = "member@example.com";
    const post = (path: string, body: object, cookie = "") =>
      auth.handler(
        new Request(origin + "/api/auth/" + path, {
          method: "POST",
          headers: { origin, cookie, "content-type": "application/json" },
          body: JSON.stringify(body),
        }),
      );
    const send = () => post("email-otp/send-verification-otp", { email, type: "sign-in" });
    const verify = () => post("sign-in/email-otp", { email, otp: code });
    expect((await send()).ok).toBe(true);
    expect(code).toMatch(/^\d{6}$/);
    const first = await verify();
    expect(first.ok).toBe(true);
    const { user } = await first.json();
    const header = first.headers.get("set-cookie") ?? "";
    expect(header).toMatch(/Max-Age=34560000/i);
    const cookie = header.split(";")[0] ?? "";
    expect((await verify()).ok).toBe(false);
    expect((await post("sign-out", {}, cookie)).ok).toBe(true);
    expect(await auth.api.getSession({ headers: new Headers({ cookie }) })).toBeNull();
    expect((await send()).ok).toBe(true);
    expect((await (await verify()).json()).user.id).toBe(user.id);
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
