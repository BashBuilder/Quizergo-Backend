import "dotenv/config";
import fs from "node:fs";
import dotenv from "dotenv";

// dotenv does not override variables already exported in the shell. In
// development `.env` is the source of truth for Google OAuth, so a stale
// exported value cannot shadow it and block the redirect.
if (process.env.NODE_ENV !== "production") {
  try {
    const fileEnv = dotenv.parse(fs.readFileSync(".env"));
    for (const key of [
      "GOOGLE_CLIENT_ID",
      "GOOGLE_CLIENT_SECRET",
      "GOOGLE_CALLBACK_URL",
      "GOOGLE_SUCCESS_REDIRECT_URL",
    ] as const) {
      const value = fileEnv[key];
      if (value) process.env[key] = value;
    }
  } catch {
    // No .env file: keep the process environment.
  }
}

export const logDirectory = process.env.LOG_DIRECTORY || "logs";
export const environment = process.env.NODE_ENV || "development";
export const port = parseInt(process.env.PORT || "", 10) || 4000;

// token
export const tokenInfo = {
  accessTokenValidity:
    parseInt(process.env.ACCESS_TOKEN_VALIDITY_SEC || "") || 3600,
  refreshTokenValidity:
    parseInt(process.env.REFRESH_TOKEN_VALIDITY_SEC || "") || 86400,
  issuer: process.env.JWT_ISSUER || "",
  audience: process.env.JWT_AUDIENCE || "",
  secret: process.env.JWT_SECRET || "",
  algorithm: process.env.JWT_ALGORITHM || "",
};

// A raw URL cannot contain whitespace, so trim one and drop a trailing
// inline comment such as `http://host/callback # dev`.
const cleanUrlEnv = (value: string | undefined) =>
  (value || "").trim().replace(/\s+(?:#|\/\/).*$/, "").trim();

// Getters so a value changed at runtime (tests) is picked up.
export const googleOAuth = {
  get clientId() {
    return (process.env.GOOGLE_CLIENT_ID || "").trim();
  },
  get clientSecret() {
    return (process.env.GOOGLE_CLIENT_SECRET || "").trim();
  },
  get callbackUrl() {
    return cleanUrlEnv(process.env.GOOGLE_CALLBACK_URL);
  },
  // Frontend page the browser returns to after the Google round trip.
  get successRedirectUrl() {
    return cleanUrlEnv(process.env.GOOGLE_SUCCESS_REDIRECT_URL);
  },
};

// Tests wipe tables, so they must never point at the main database.
export const postgresConnectionString =
  (environment === "test" ? process.env.TEST_DB_URL : process.env.DB_URL) || "";

// Tests flush keys, so they must never point at the main Redis instance.
export const redisUrl =
  (environment === "test"
    ? process.env.TEST_REDIS_URL
    : process.env.REDIS_URL) || "";
