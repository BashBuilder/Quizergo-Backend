import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import axios from "axios";
import app from "../src/app.js";
import { prisma } from "../src/config/prisma.js";
import redisClient from "../src/cache/index.js";
import { version } from "../src/routes/index.js";

vi.mock("axios", () => ({
  default: { post: vi.fn(), get: vi.fn() },
}));

const mockedAxios = vi.mocked(axios, true);
const redirectUrl = "https://app.test/auth/callback";

beforeAll(() => {
  process.env.GOOGLE_CLIENT_ID = "test-client-id";
  process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";
  process.env.GOOGLE_CALLBACK_URL =
    "https://api.test/api/v1/auth/google/callback";
  process.env.GOOGLE_SUCCESS_REDIRECT_URL = redirectUrl;
});

beforeEach(() => {
  mockedAxios.post.mockReset();
  mockedAxios.get.mockReset();
});

describe("Google OAuth", () => {
  it("redirects to Google with a state parameter", async () => {
    const res = await request(app).get(`/${version}/auth/google`);

    expect(res.status).toBe(302);
    const location = new URL(res.headers.location);
    expect(location.origin + location.pathname).toBe(
      "https://accounts.google.com/o/oauth2/v2/auth",
    );
    expect(location.searchParams.get("client_id")).toBe("test-client-id");
    expect(location.searchParams.get("state")).toBeTruthy();
  });

  it("names the bad variable when the callback URL is malformed", async () => {
    const original = process.env.GOOGLE_CALLBACK_URL;
    process.env.GOOGLE_CALLBACK_URL = "not-a-url";
    try {
      const res = await request(app).get(`/${version}/auth/google`);

      expect(res.status).toBe(500);
      expect(res.body.message).toContain("GOOGLE_CALLBACK_URL");
    } finally {
      process.env.GOOGLE_CALLBACK_URL = original;
    }
  });

  it("rejects a callback with an unknown state", async () => {
    const res = await request(app)
      .get(`/${version}/auth/google/callback`)
      .query({ code: "abc", state: "not-issued" });

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(`${redirectUrl}?oauth=failed`);
  });

  it("creates a verified user, sets cookies and redirects on success", async () => {
    await redisClient.set("oauth:state:good-state", "1", { EX: 60 });
    mockedAxios.post.mockResolvedValue({ data: { access_token: "token" } });
    mockedAxios.get.mockResolvedValue({
      data: {
        email: "google-user@test.dev",
        email_verified: true,
        given_name: "Ada",
        family_name: "Lovelace",
      },
    });

    const res = await request(app)
      .get(`/${version}/auth/google/callback`)
      .query({ code: "good-code", state: "good-state" });

    expect(res.status).toBe(302);
    const location = new URL(res.headers.location);
    expect(location.searchParams.get("oauth")).toBe("success");
    expect(location.searchParams.get("ticket")).toBeTruthy();
    const cookies = res.headers["set-cookie"] as unknown as string[];
    expect(cookies.some((cookie) => cookie.startsWith("accessToken="))).toBe(
      true,
    );
    expect(cookies.some((cookie) => cookie.startsWith("refreshToken="))).toBe(
      true,
    );

    const user = await prisma.user.findUnique({
      where: { email: "google-user@test.dev" },
    });
    expect(user?.isVerified).toBe(true);
    expect(user?.firstName).toBe("Ada");

    // State is single use.
    const replay = await request(app)
      .get(`/${version}/auth/google/callback`)
      .query({ code: "good-code", state: "good-state" });
    expect(replay.status).toBe(302);
    expect(replay.headers.location).toBe(`${redirectUrl}?oauth=failed`);
  });

  it("rejects an unverified Google email", async () => {
    await redisClient.set("oauth:state:unverified", "1", { EX: 60 });
    mockedAxios.post.mockResolvedValue({ data: { access_token: "token" } });
    mockedAxios.get.mockResolvedValue({
      data: { email: "unverified@test.dev", email_verified: false },
    });

    const res = await request(app)
      .get(`/${version}/auth/google/callback`)
      .query({ code: "code", state: "unverified" });

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(`${redirectUrl}?oauth=failed`);
    expect(
      await prisma.user.findUnique({ where: { email: "unverified@test.dev" } }),
    ).toBeNull();
  });

  it("redirects to failed when Google returns an OAuth error", async () => {
    const res = await request(app)
      .get(`/${version}/auth/google/callback`)
      .query({ error: "access_denied", state: "somestate" });

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(`${redirectUrl}?oauth=failed`);
  });
});
