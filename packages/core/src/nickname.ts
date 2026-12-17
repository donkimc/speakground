/** Letters (including Hangul), numbers, and single spaces. Two to 40 characters. */
const NICKNAME = /^[\p{L}\p{N}]+(?: [\p{L}\p{N}]+)*$/u;

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 40;

export function cleanNickname(
  value: string,
): { ok: true; nickname: string } | { ok: false; error: string } {
  const nickname = value.trim().replace(/\s+/g, " ");
  if (nickname.length < NICKNAME_MIN) {
    return { ok: false, error: "Use at least 2 characters." };
  }
  if (nickname.length > NICKNAME_MAX) {
    return { ok: false, error: "Use at most 40 characters." };
  }
  if (!NICKNAME.test(nickname)) {
    return { ok: false, error: "Use letters, numbers, and spaces." };
  }
  return { ok: true, nickname };
}
