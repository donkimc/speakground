import { expect, it } from "vitest";

import { isTestAccountEmail, signInOtp, TEST_ACCOUNT_OTP } from "./test-account";

it("uses the fixed code only for the test email", () => {
  expect(isTestAccountEmail("Hello@SpeakGround.club")).toBe(true);
  expect(signInOtp("hello@speakground.club")).toBe(TEST_ACCOUNT_OTP);
  expect(signInOtp("member@example.com")).toMatch(/^\d{6}$/);
});
