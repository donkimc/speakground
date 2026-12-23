import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import type { NextConfig } from "next";

// Next reads env from apps/web. The local file lives at the repo root.
const rootEnv = join(dirname(fileURLToPath(import.meta.url)), "../../.env");
if (existsSync(rootEnv)) {
  for (const line of readFileSync(rootEnv, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

/**
 * Baseline security headers (docs/PLAN.md §7). The CSP is tightened further
 * when third-party scripts (Sentry) are added in Phase 1.
 */
// React's dev tools reconstruct call stacks with eval(). Production builds do not.
const scriptSrc =
  process.env.NODE_ENV === "development"
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    : "script-src 'self' 'unsafe-inline'";

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      scriptSrc,
      "worker-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      // OpenStreetMap tiles for the meetup place map.
      "img-src 'self' data: blob: https://tile.openstreetmap.org",
      "media-src 'self' blob:",
      "font-src 'self'",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Microphone stays allowed for our own origin: shadowing records on-device.
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
];

// Monorepo root: lets Turbopack and output tracing resolve workspace packages.
const monorepoRoot = new URL("../..", import.meta.url).pathname;

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: monorepoRoot,
  turbopack: { root: monorepoRoot },
  transpilePackages: [
    "@fluentloop/ai",
    "@fluentloop/core",
    "@fluentloop/db",
    "@fluentloop/evals",
    "@fluentloop/ui",
  ],
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
