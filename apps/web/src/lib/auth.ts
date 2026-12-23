import { schema } from "@fluentloop/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { emailOTP } from "better-auth/plugins";
import { Resend } from "resend";

import { getDb } from "./db";
import { loadWebEnv } from "./env";
import { isTestAccountEmail, signInOtp } from "./test-account";

function createAuth() {
  const env = loadWebEnv();
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    onAPIError: {
      errorURL: `${env.BETTER_AUTH_URL}/join`,
    },
    // Renew the persistent cookie on active sessions. Browsers cap cookie lifetimes.
    session: { expiresIn: 400 * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
    // Railway sets X-Real-IP to the visitor. Without this, Better Auth cannot
    // read a multi-hop X-Forwarded-For and every member shares one rate-limit bucket.
    advanced: {
      ipAddress: {
        ipAddressHeaders: ["x-real-ip"],
      },
    },
    disabledPaths: [
      "/email-otp/request-password-reset",
      "/forget-password/email-otp",
      "/email-otp/reset-password",
    ],
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema,
    }),
    user: {
      additionalFields: {
        displayName: {
          type: "string",
          required: false,
          input: true,
        },
        consentedAt: {
          type: "date",
          required: false,
          input: false,
        },
        showKorean: {
          type: "boolean",
          required: false,
          defaultValue: true,
          input: true,
        },
        leaderboardOptIn: {
          type: "boolean",
          required: false,
          defaultValue: false,
          input: true,
        },
        inviteCodeUsed: {
          type: "string",
          required: false,
          input: false,
        },
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 300,
        storeOTP: "hashed",
        generateOTP({ email }) {
          return signInOtp(email);
        },
        async sendVerificationOTP({ email, otp, type }) {
          if (isTestAccountEmail(email)) return;
          if (type !== "sign-in" || !env.RESEND_API_KEY) {
            throw new Error("Email sign-in is unavailable.");
          }
          const result = await new Resend(env.RESEND_API_KEY).emails.send({
            from: env.EMAIL_FROM,
            to: email,
            subject: "Your SpeakGround sign-in code",
            text: `Your SpeakGround code is ${otp}. It expires in five minutes.`,
          });
          if (result.error) {
            console.error("[auth] sign-in email failed:", result.error.message);
            throw new Error(result.error.message);
          }
        },
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;

const globalForAuth = globalThis as typeof globalThis & { __fluentloopAuth?: Auth };

export function getAuth(): Auth {
  if (!globalForAuth.__fluentloopAuth) {
    globalForAuth.__fluentloopAuth = createAuth();
  }
  return globalForAuth.__fluentloopAuth;
}
