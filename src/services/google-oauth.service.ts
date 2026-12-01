import crypto from "node:crypto";
import axios from "axios";
import redisClient from "../cache/index.js";
import { googleOAuth } from "../config/config.js";
import { prisma } from "../config/prisma.js";
import {
  BadRequestError,
  ConfigurationError,
  InternalServerError,
} from "../lib/errors.js";
import { hashPassword } from "../lib/utility.js";

const AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";
const PROVIDER_TIMEOUT_MS = 10_000;
const STATE_TTL_SEC = 600;

export interface GoogleProfile {
  email: string;
  firstName: string;
  lastName: string;
}

const assertAbsoluteUrl = (name: string, value: string) => {
  if (!value) throw new ConfigurationError(`${name} is empty`);
  // Remove possible carriage return or weird control characters that .trim() might miss
  const sanitized = value.replace(/[\r\n\t\s]+$/, "").trim();
  if (/\s/.test(sanitized)) {
    throw new ConfigurationError(
      `${name} contains whitespace or an inline comment; keep the value on one line`,
    );
  }
  let parsed: URL;
  try {
    parsed = new URL(sanitized);
  } catch {
    throw new ConfigurationError(
      `${name} must be an absolute URL including http:// or https:// (got: ${JSON.stringify(sanitized)})`,
    );
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new ConfigurationError(`${name} must use http:// or https://`);
  }
  return sanitized; // Return cleaned
};

const assertConfigured = () => {
  if (
    !googleOAuth.clientId ||
    !googleOAuth.clientSecret ||
    !googleOAuth.callbackUrl ||
    !googleOAuth.successRedirectUrl
  ) {
    throw new ConfigurationError(
      `Google OAuth is not configured: cid=${!!googleOAuth.clientId}, cs=${!!googleOAuth.clientSecret}, cb=${!!googleOAuth.callbackUrl}, sr=${!!googleOAuth.successRedirectUrl}`,
    );
  }
  // Store cleaned values in a temp object if needed, or just re-validate
  assertAbsoluteUrl("GOOGLE_CALLBACK_URL", googleOAuth.callbackUrl);
  assertAbsoluteUrl(
    "GOOGLE_SUCCESS_REDIRECT_URL",
    googleOAuth.successRedirectUrl,
  );
};

export const buildGoogleAuthUrl = async (): Promise<string> => {
  assertConfigured();
  const state = crypto.randomBytes(32).toString("hex");
  await redisClient.set(`oauth:state:${state}`, "1", { EX: STATE_TTL_SEC });
  const params = new URLSearchParams({
    client_id: googleOAuth.clientId,
    redirect_uri: googleOAuth.callbackUrl,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  return `${AUTHORIZE_URL}?${params.toString()}`;
};

export const consumeOAuthState = async (state: string): Promise<boolean> => {
  const stored = await redisClient.getDel(`oauth:state:${state}`);
  return stored !== null;
};

export const fetchGoogleProfile = async (
  code: string,
): Promise<GoogleProfile> => {
  assertConfigured();
  try {
    const { data: tokenData } = await axios.post<{ access_token?: string }>(
      TOKEN_URL,
      new URLSearchParams({
        code,
        client_id: googleOAuth.clientId,
        client_secret: googleOAuth.clientSecret,
        redirect_uri: googleOAuth.callbackUrl,
        grant_type: "authorization_code",
      }).toString(),
      {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        timeout: PROVIDER_TIMEOUT_MS,
      },
    );
    const accessToken = tokenData.access_token;
    if (!accessToken) throw new Error("Google returned no access token");

    const { data: info } = await axios.get<{
      email?: unknown;
      email_verified?: unknown;
      given_name?: unknown;
      family_name?: unknown;
      name?: unknown;
    }>(USERINFO_URL, {
      headers: { Authorization: `Bearer ${accessToken}` },
      timeout: PROVIDER_TIMEOUT_MS,
    });

    if (typeof info.email !== "string" || info.email_verified !== true) {
      throw new BadRequestError("Google account email is not verified");
    }
    const fullName = typeof info.name === "string" ? info.name : "";
    return {
      email: info.email,
      firstName:
        typeof info.given_name === "string"
          ? info.given_name
          : fullName.split(" ")[0] || "User",
      lastName:
        typeof info.family_name === "string"
          ? info.family_name
          : fullName.split(" ").slice(1).join(" "),
    };
  } catch (error) {
    if (error instanceof BadRequestError) throw error;
    throw new InternalServerError("Google authentication failed");
  }
};

export const findOrCreateGoogleUser = async (profile: GoogleProfile) => {
  const existing = await prisma.user.findUnique({
    where: { email: profile.email },
  });
  if (existing) {
    const user = existing.isVerified
      ? existing
      : await prisma.user.update({
          where: { id: existing.id },
          data: { isVerified: true },
        });
    return { user, created: false };
  }

  const password = await hashPassword(crypto.randomBytes(32).toString("hex"));
  const user = await prisma.user.create({
    data: {
      email: profile.email,
      firstName: profile.firstName,
      lastName: profile.lastName,
      password,
      isVerified: true,
    },
  });
  return { user, created: true };
};
