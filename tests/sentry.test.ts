import { describe, expect, it } from "vitest";
import {
  isSentryEnabled,
  scrubSentryEvent,
  shouldReportToSentry,
} from "../src/instrument.js";
import {
  BadRequestError,
  ConfigurationError,
  InternalServerError,
  NotFoundError,
  UnauthorizedError,
} from "../src/lib/errors.js";

describe("Sentry monitoring helpers", () => {
  it("stays disabled in test environment", () => {
    expect(isSentryEnabled).toBe(false);
  });

  it("ignores operational 4xx AppErrors", () => {
    expect(shouldReportToSentry(new BadRequestError("bad input"))).toBe(false);
    expect(shouldReportToSentry(new UnauthorizedError())).toBe(false);
    expect(shouldReportToSentry(new NotFoundError())).toBe(false);
  });

  it("reports 5xx AppErrors and unexpected Errors", () => {
    expect(shouldReportToSentry(new InternalServerError())).toBe(true);
    expect(shouldReportToSentry(new ConfigurationError())).toBe(true);
    expect(shouldReportToSentry(new Error("boom"))).toBe(true);
  });

  it("scrubs sensitive auth and API key headers before sending", () => {
    const event = scrubSentryEvent({
      request: {
        headers: {
          authorization: "Bearer secret-jwt",
          Cookie: "session=abc",
          "x-api-key": "raw-api-key",
          "user-agent": "Quizergo/1.0",
        },
      },
    } as never);

    expect(event.request?.headers).toEqual({
      authorization: "[Filtered]",
      Cookie: "[Filtered]",
      "x-api-key": "[Filtered]",
      "user-agent": "Quizergo/1.0",
    });
  });
});
