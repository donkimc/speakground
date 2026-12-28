import { z } from "zod";

const optional = z
  .string()
  .optional()
  .transform((value) => (value?.trim() ? value.trim() : undefined));

/**
 * Worker configuration, validated at startup so a misconfigured cron run
 * fails immediately instead of halfway through generation.
 */
const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DRY_RUN: z
      .enum(["true", "false"])
      .default("true")
      .transform((v) => v === "true"),
    DATABASE_URL: optional,
    GROQ_API_KEY: optional,
    GROQ_FAST_MODEL: optional.transform((value) => value ?? "openai/gpt-oss-20b"),
    GROQ_STRONG_MODEL: optional.transform((value) => value ?? "openai/gpt-oss-120b"),
  })
  .superRefine((env, ctx) => {
    if (env.DRY_RUN) return;
    for (const key of ["DATABASE_URL", "GROQ_API_KEY"] as const) {
      if (!env[key]) {
        ctx.addIssue({ code: "custom", path: [key], message: `${key} is required.` });
      }
    }
  });

export type WorkerEnv = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): WorkerEnv {
  return envSchema.parse(source);
}
