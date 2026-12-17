import type { ProfileFruit } from "@fluentloop/core";
import type { ReactNode } from "react";

/** A drawn fruit, used as the profile picture a member picks. */
export function FruitIcon({
  fruit,
  className = "size-14",
}: {
  fruit: ProfileFruit;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {FRUIT[fruit]}
    </svg>
  );
}

const FRUIT: Record<ProfileFruit, ReactNode> = {
  blueberry: (
    <>
      <ellipse cx="32" cy="52" rx="16" ry="4" fill="#d7eef9" />
      <circle cx="22" cy="40" r="10" fill="#3146c9" />
      <circle cx="40" cy="38" r="11" fill="#2436b0" />
      <circle cx="31" cy="28" r="11" fill="#4a62ee" />
      <circle cx="27" cy="24" r="3" fill="#d5defe" />
      <path d="M31 16c3 3 7 4 10 3" fill="none" stroke="#2f7a38" strokeWidth="2" />
      <ellipse cx="42" cy="16" rx="6" ry="3" fill="#3d9a4a" transform="rotate(-24 42 16)" />
    </>
  ),
  peach: (
    <>
      <ellipse cx="32" cy="54" rx="14" ry="3.5" fill="#d7eef9" />
      <circle cx="32" cy="36" r="16" fill="#ffb067" />
      <path d="M32 22c.6 8 .4 16 0 26" fill="none" stroke="#e8893a" strokeWidth="1.6" />
      <path d="M32 24c1-7 3-11 3-11" fill="none" stroke="#6b3e1f" strokeWidth="2" />
      <ellipse cx="42" cy="16" rx="8" ry="3.5" fill="#3d9a4a" transform="rotate(-18 42 16)" />
      <ellipse cx="26" cy="30" rx="4" ry="6" fill="#ffe0c2" opacity="0.7" />
    </>
  ),
  lemon: (
    <>
      <ellipse cx="32" cy="54" rx="14" ry="3.5" fill="#d7eef9" />
      <ellipse cx="32" cy="34" rx="13" ry="18" fill="#ffe14a" transform="rotate(-18 32 34)" />
      <ellipse cx="27" cy="28" rx="4" ry="7" fill="#fff7b0" transform="rotate(-18 27 28)" />
      <path d="M24 20c6-6 12-6 16-2" fill="none" stroke="#e2c107" strokeWidth="1.5" />
    </>
  ),
  apple: (
    <>
      <ellipse cx="32" cy="54" rx="14" ry="3.5" fill="#d7eef9" />
      <circle cx="26" cy="36" r="13" fill="#e23d3d" />
      <circle cx="38" cy="36" r="12" fill="#c62828" />
      <path d="M32 26c0-8 5-13 9-13" fill="none" stroke="#5d3a1a" strokeWidth="2" />
      <ellipse cx="43" cy="15" rx="7" ry="3" fill="#2e8b3a" transform="rotate(28 43 15)" />
      <ellipse cx="24" cy="32" rx="3" ry="5" fill="#ff8d8d" opacity="0.7" />
    </>
  ),
  grape: (
    <>
      <ellipse cx="32" cy="54" rx="14" ry="3.5" fill="#d7eef9" />
      <circle cx="32" cy="44" r="7" fill="#6a3d9a" />
      <circle cx="24" cy="40" r="7" fill="#7b49b0" />
      <circle cx="40" cy="40" r="7" fill="#5c3488" />
      <circle cx="28" cy="32" r="7" fill="#8a56c2" />
      <circle cx="37" cy="31" r="7" fill="#7344a4" />
      <circle cx="32" cy="24" r="6.5" fill="#9a67d0" />
      <circle cx="30" cy="22" r="2" fill="#e4d4f5" />
      <path d="M32 16v6" stroke="#3d7a32" strokeWidth="2" />
      <ellipse cx="40" cy="14" rx="7" ry="3" fill="#3d9a4a" transform="rotate(20 40 14)" />
    </>
  ),
  pear: (
    <>
      <ellipse cx="32" cy="54" rx="14" ry="3.5" fill="#d7eef9" />
      <path
        d="M34 16c7 1 9 8 7 13-1 3 5 7 5 14 0 8-7 13-14 13s-14-6-14-14c0-7 5-9 6-13 2-7 3-14 10-13z"
        fill="#d2e86a"
      />
      <ellipse cx="28" cy="36" rx="3.5" ry="7" fill="#eaf6b0" />
      <path d="M34 16c1-5 4-8 4-8" fill="none" stroke="#5d3a1a" strokeWidth="2" />
      <ellipse cx="42" cy="10" rx="6" ry="2.5" fill="#3d9a4a" transform="rotate(24 42 10)" />
    </>
  ),
  star: (
    <>
      <ellipse cx="32" cy="54" rx="14" ry="3.5" fill="#d7eef9" />
      <polygon
        points="32,12 37,26 52,26 40,35 45,50 32,41 19,50 24,35 12,26 27,26"
        fill="#ffd23a"
      />
      <polygon points="32,18 35,27 32,32 29,27" fill="#fff3b0" />
    </>
  ),
  flower: (
    <>
      <ellipse cx="32" cy="54" rx="14" ry="3.5" fill="#d7eef9" />
      <circle cx="32" cy="22" r="8" fill="#ff8fb8" />
      <circle cx="44" cy="30" r="8" fill="#ff7aa8" />
      <circle cx="40" cy="42" r="8" fill="#ff9ec4" />
      <circle cx="24" cy="42" r="8" fill="#ff7aa8" />
      <circle cx="20" cy="30" r="8" fill="#ff9ec4" />
      <circle cx="32" cy="32" r="6" fill="#ffe14a" />
    </>
  ),
  moon: (
    <>
      <ellipse cx="32" cy="54" rx="14" ry="3.5" fill="#d7eef9" />
      <path d="M40 14c-12 2-20 12-20 22s8 20 20 22c-12 0-22-10-22-22S28 14 40 14z" fill="#ffe9a0" />
      <circle cx="30" cy="26" r="2" fill="#fff6cf" />
      <circle cx="26" cy="36" r="1.4" fill="#fff6cf" />
    </>
  ),
  cloud: (
    <>
      <ellipse cx="32" cy="54" rx="14" ry="3.5" fill="#d7eef9" />
      <ellipse cx="32" cy="38" rx="16" ry="10" fill="#d7eef9" />
      <circle cx="24" cy="36" r="9" fill="#c5e6f8" />
      <circle cx="38" cy="32" r="11" fill="#eaf6fd" />
      <circle cx="46" cy="38" r="7" fill="#b7dff6" />
    </>
  ),
  clover: (
    <>
      <ellipse cx="32" cy="54" rx="14" ry="3.5" fill="#d7eef9" />
      <circle cx="32" cy="24" r="8" fill="#3dbe62" />
      <circle cx="22" cy="34" r="8" fill="#2fa854" />
      <circle cx="42" cy="34" r="8" fill="#49c96e" />
      <circle cx="32" cy="36" r="4" fill="#7ee09a" />
      <path d="M32 40v12" stroke="#2f7a38" strokeWidth="2" />
    </>
  ),
  gem: (
    <>
      <ellipse cx="32" cy="54" rx="14" ry="3.5" fill="#d7eef9" />
      <polygon points="32,14 48,26 32,50 16,26" fill="#5b8def" />
      <polygon points="32,14 48,26 32,28 16,26" fill="#8eb4ff" />
      <polygon points="32,28 48,26 32,50" fill="#3d6fd4" />
      <polygon points="24,26 32,28 32,14" fill="#d5e4ff" />
    </>
  ),
};
