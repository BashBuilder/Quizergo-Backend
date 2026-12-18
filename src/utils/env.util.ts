import z from "zod";
import "dotenv/config";
import { ConfigurationError } from "../lib/errors.js";

// Every variable the application reads through src/config/*.
// Values are checked, never logged, so secrets stay out of the logs.
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"], {
    error: "NODE_ENV is required (development, test or production)",
  }),

  PORT: z.coerce
    .number("PORT is required and must be a number")
    .int("PORT must be an integer")
    .positive("PORT must be greater than 0"),

  LOG_DIRECTORY: z
    .string("LOG_DIRECTORY is required")
    .min(1, "LOG_DIRECTORY cannot be empty"),

  ACCESS_TOKEN_VALIDITY_SEC: z.coerce
    .number("ACCESS_TOKEN_VALIDITY_SEC is required and must be a number")
    .int("ACCESS_TOKEN_VALIDITY_SEC must be an integer")
    .positive("ACCESS_TOKEN_VALIDITY_SEC must be greater than 0"),

  REFRESH_TOKEN_VALIDITY_SEC: z.coerce
    .number("REFRESH_TOKEN_VALIDITY_SEC is required and must be a number")
    .int("REFRESH_TOKEN_VALIDITY_SEC must be an integer")
    .positive("REFRESH_TOKEN_VALIDITY_SEC must be greater than 0"),

  JWT_ISSUER: z.string("JWT_ISSUER is required").min(1, "JWT_ISSUER cannot be empty"),
  JWT_AUDIENCE: z
    .string("JWT_AUDIENCE is required")
    .min(1, "JWT_AUDIENCE cannot be empty"),
  JWT_SECRET: z.string("JWT_SECRET is required").min(1, "JWT_SECRET cannot be empty"),
  JWT_ALGORITHM: z
    .string("JWT_ALGORITHM is required")
    .min(1, "JWT_ALGORITHM cannot be empty"),

  DB_URL: z.url("DB_URL must be a valid connection URL"),
  // Required when NODE_ENV is test; checked by the refine below.
  TEST_DB_URL: z.url("TEST_DB_URL must be a valid connection URL").optional(),
  REDIS_URL: z.url("REDIS_URL must be a valid connection URL"),
  // Required when NODE_ENV is test; checked by the refine below.
  TEST_REDIS_URL: z
    .url("TEST_REDIS_URL must be a valid connection URL")
    .optional(),

  RESEND_API_KEY: z
    .string("RESEND_API_KEY is required")
    .min(1, "RESEND_API_KEY cannot be empty"),
  RESEND_CONTACT_EMAIL: z.email(
    "RESEND_CONTACT_EMAIL must be a valid email address",
  ),

  // Google OAuth. Optional: the routes refuse to start the flow when unset.
  // Format is checked when the flow runs, so a bad value cannot block startup.
  GOOGLE_CLIENT_ID: z.string().trim().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().trim().min(1).optional(),
  GOOGLE_CALLBACK_URL: z.string().trim().min(1).optional(),
  GOOGLE_SUCCESS_REDIRECT_URL: z.string().trim().min(1).optional(),

  // Qbot LLM Configuration
  Qbot_LLM_PROVIDER: z.enum(["openai", "anthropic", "openrouter", "deepseek"]).default("openai"),
  Qbot_LLM_API_KEY: z.string("Qbot_LLM_API_KEY is required").min(1),
  Qbot_LLM_MODEL: z
    .string("Qbot_LLM_MODEL is required")
    .trim()
    .min(1, "Qbot_LLM_MODEL cannot be empty"),
  Qbot_LLM_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.7),
  Qbot_LLM_MAX_TOKENS: z.coerce.number().int().positive().default(4000),
  Qbot_LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(60000),
  Qbot_LLM_MAX_RETRIES: z.coerce.number().int().nonnegative().default(2),
  Qbot_MAX_HISTORY_MESSAGES: z.coerce.number().int().positive().default(20),
  Qbot_SUMMARY_THRESHOLD: z.coerce.number().int().positive().default(16),
  Qbot_RECENT_MESSAGES_KEEP: z.coerce.number().int().nonnegative().default(6),
  Qbot_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  Qbot_RATE_LIMIT_WINDOW_SEC: z.coerce.number().int().positive().default(60),

  // Sentry error & performance monitoring (optional; disabled when unset or in test)
  SENTRY_DSN: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.url("SENTRY_DSN must be a valid URL").optional(),
  ),
  SENTRY_ENVIRONMENT: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().trim().min(1).optional(),
  ),
  SENTRY_RELEASE: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().trim().min(1).optional(),
  ),
  SENTRY_TRACES_SAMPLE_RATE: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.coerce.number().min(0).max(1).optional(),
  ),
}).refine(
  (env) =>
    env.NODE_ENV !== "test" || Boolean(env.TEST_DB_URL && env.TEST_REDIS_URL),
  {
    message:
      "TEST_DB_URL and TEST_REDIS_URL are required when NODE_ENV is test",
    path: ["TEST_DB_URL"],
  },
);

export type Env = z.infer<typeof envSchema>;

export const handleEnv = async (): Promise<void> => {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");

    throw new ConfigurationError(
      `Invalid environment configuration:\n${problems}`,
    );
  }
};
