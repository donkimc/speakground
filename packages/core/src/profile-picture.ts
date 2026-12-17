/** Pictures a member can pick. A custom photo is stored separately. */
export const PROFILE_FRUITS = [
  "blueberry",
  "peach",
  "lemon",
  "apple",
  "grape",
  "pear",
  "star",
  "flower",
  "moon",
  "cloud",
  "clover",
  "gem",
] as const;

export type ProfileFruit = (typeof PROFILE_FRUITS)[number];

export function isProfileFruit(value: string): value is ProfileFruit {
  return (PROFILE_FRUITS as readonly string[]).includes(value);
}
