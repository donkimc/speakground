/** Production test member. Only this email may use the fixed sign-in code. */
export const TEST_ACCOUNT_EMAIL = "hello@speakground.club";
export const TEST_ACCOUNT_OTP = "123456";
export const TEST_ACCOUNT_NICKNAME = "HelloTest";
export const TEST_ACCOUNT_USER_ID = "test-hello-speakground";

export function isTestAccountEmail(email: string): boolean {
  return email.trim().toLowerCase() === TEST_ACCOUNT_EMAIL;
}

export function signInOtp(email: string): string {
  if (isTestAccountEmail(email)) return TEST_ACCOUNT_OTP;
  const value = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
  return String(value % 1_000_000).padStart(6, "0");
}
