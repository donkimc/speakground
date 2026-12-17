import { expect, test } from "@playwright/test";

test("home page renders with Korean helper text", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "A private home for the group.",
  );
  await expect(page.locator('[lang="ko"]').first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Enter with your email" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
});

test("login requests an email code", async ({ page }) => {
  await page.goto("/join?intent=login");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Log in");
  await expect(page.getByRole("button", { name: "Email me a code" })).toBeVisible();
});

test("join page accepts an email address", async ({ page }) => {
  await page.goto("/join");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Join SpeakGround");
  await expect(page.getByLabel("Email address")).toBeVisible();
});

test("placement requires sign-in", async ({ page }) => {
  await page.goto("/placement");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Join SpeakGround");
});

test("member pages require sign-in", async ({ page }) => {
  for (const path of ["/me", "/host", "/pending", "/events", "/chat", "/board", "/album"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Join SpeakGround");
  }
});

test("chat stream requires sign-in", async ({ request }) => {
  const response = await request.get("/api/chat/group-main/stream");
  expect(response.status()).toBe(401);
});

test("photos require sign-in", async ({ request }) => {
  const response = await request.get("/api/photos/anything?size=thumb");
  expect(response.status()).toBe(401);
});

test("health endpoint responds", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBe(true);
  expect(await response.json()).toEqual({ status: "ok" });
});

test("security headers are set", async ({ request }) => {
  const response = await request.get("/");
  expect(response.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
});
