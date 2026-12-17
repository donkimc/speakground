import { z } from "zod";

/**
 * Web app env, validated at first use so misconfiguration fails loudly.
 * Email code delivery requires Resend credentials.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().trim().min(1).default("SpeakGround <onboarding@resend.dev>"),
  GROQ_API_KEY: z.string().min(1).optional(),
  GROQ_FAST_MODEL: z.string().min(1).default("openai/gpt-oss-20b"),
  GROQ_STRONG_MODEL: z.string().min(1).default("openai/gpt-oss-120b"),
  // Photo album storage: a Railway Bucket (S3-compatible). Names match the bucket's
  // Credentials tab. The album is off until these are set.
  BUCKET: z.string().min(1).optional(),
  ACCESS_KEY_ID: z.string().min(1).optional(),
  SECRET_ACCESS_KEY: z.string().min(1).optional(),
  REGION: z.string().min(1).default("auto"),
  ENDPOINT: z.url().optional(),
  /** "path" (endpoint/bucket/key) or "virtual" (bucket.endpoint/key). */
  BUCKET_URL_STYLE: z.enum(["path", "virtual"]).default("path"),
});

export type WebEnv = z.infer<typeof envSchema>;

type EnvSource = Record<string, string | undefined>;

let cached: WebEnv | undefined;

export function loadWebEnv(source: EnvSource = process.env): WebEnv {
  if (cached && source === process.env) return cached;
  // A blank line in .env is "not set", so optional bucket and mail settings stay off.
  const normalized = Object.fromEntries(
    Object.entries(source).map(([key, value]) => [
      key,
      typeof value === "string" && value.trim() === "" ? undefined : value,
    ]),
  );
  const parsed = envSchema.parse(normalized);
  if (source === process.env) cached = parsed;
  return parsed;
}

export function isGroqConfigured(env: WebEnv = loadWebEnv()): boolean {
  return Boolean(env.GROQ_API_KEY);
}

export function isStorageConfigured(env: WebEnv = loadWebEnv()): boolean {
  return Boolean(env.ENDPOINT && env.BUCKET && env.ACCESS_KEY_ID && env.SECRET_ACCESS_KEY);
}
