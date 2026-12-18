import "dotenv/config";
import * as Sentry from "@sentry/node";
import { AppError } from "./lib/errors.js";

const SENSITIVE_HEADERS = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
]);

export function shouldReportToSentry(error: unknown): boolean {
  if (error instanceof AppError) {
    return error.statusCode >= 500;
  }
  return true;
}

export function scrubSentryEvent<T extends Sentry.ErrorEvent>(event: T): T {
  const headers = event.request?.headers;
  if (headers) {
    for (const key of Object.keys(headers)) {
      if (SENSITIVE_HEADERS.has(key.toLowerCase())) {
        headers[key] = "[Filtered]";
      }
    }
  }
  return event;
}

const dsn = (process.env.SENTRY_DSN || "").trim();
const env = (process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || "development").trim();
const isTest = process.env.NODE_ENV === "test";

const parsedTraceRate = Number(process.env.SENTRY_TRACES_SAMPLE_RATE);
const tracesSampleRate = Number.isFinite(parsedTraceRate)
  ? Math.min(1, Math.max(0, parsedTraceRate))
  : env === "production"
    ? 0.1
    : 1.0;

export const isSentryEnabled = Boolean(dsn) && !isTest;

if (isSentryEnabled) {
  Sentry.init({
    dsn,
    environment: env,
    release: (process.env.SENTRY_RELEASE || "").trim() || undefined,
    tracesSampleRate,
    beforeSend(event, hint) {
      if (hint?.originalException && !shouldReportToSentry(hint.originalException)) {
        return null;
      }
      return scrubSentryEvent(event);
    },
  });
}

export { Sentry };
