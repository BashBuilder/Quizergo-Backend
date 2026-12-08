import crypto from "node:crypto";
import { prisma } from "../config/prisma.js";
import redisClient from "../cache/index.js";
import { tokenInfo } from "../config/config.js";
import { KeyStatus, KeyStore, User } from "../generated/prisma/client.js";
import {
  BadRequestError,
  BadTokenError,
  ValidationError,
} from "../lib/errors.js";
import { createTokens, validateToken, validateTokenData } from "../lib/jwt.js";
import {
  decryptPassword,
  generateOtp,
  generatePasswordResetOtp,
  hashPassword,
  passwordResetOtpKey,
  verifyOtp,
} from "../lib/utility.js";
import {
  ResendOtp,
  UserLogin,
  UserRegister,
  VerifyUser,
} from "../models/auth.model.js";
import {
  fetchGoogleProfile,
  findOrCreateGoogleUser,
} from "./google-oauth.service.js";

// The ticket is the only way the frontend can see the tokens: the cookies are
// httpOnly and the access token is a bearer token, not a cookie session.
const OAUTH_TICKET_TTL_SEC = 120;

export async function saveUserToken(
  client: User,
  primaryKey: string,
  secondaryKey: string,
) {
  try {
    return await prisma.keyStore.upsert({
      where: { client: client.id },
      update: {
        primaryKey,
        secondaryKey,
        status: KeyStatus.ACTIVE,
      },
      create: {
        client: client.id,
        primaryKey,
        secondaryKey,
        status: KeyStatus.ACTIVE,
      },
    });
  } catch {
    throw new ValidationError("Failed to create user token");
  }
}

export async function issueSessionTokens(user: User) {
  const accessTokenKey = crypto.randomBytes(64).toString("hex");
  const refreshTokenKey = crypto.randomBytes(64).toString("hex");

  await saveUserToken(user, accessTokenKey, refreshTokenKey);
  return createTokens(user, accessTokenKey, refreshTokenKey);
}

async function ensurePendingVerificationOtp(
  email: string,
  flow: "registration" | "login",
): Promise<{ status: "pending_otp"; message: string }> {
  const existingOtp = await redisClient.get(`otp:auth:${email}`);
  if (existingOtp) {
    return {
      status: "pending_otp",
      message: "OTP verification pending. Please verify your email.",
    };
  }
  await generateOtp(email, "auth");
  return {
    status: "pending_otp",
    message: `OTP sent to your email. Please verify to complete ${flow}.`,
  };
}

export async function registerUserService(input: UserRegister) {
  const { email, firstName, lastName, password } = input;
  const user = await prisma.user.findUnique({ where: { email } });
  if (user) {
    if (!user.isVerified) {
      return ensurePendingVerificationOtp(email, "registration");
    }
    throw new ValidationError("User already exist, login to continue");
  }

  const hashedPassword = await hashPassword(password);
  await generateOtp(email, "auth");
  await prisma.user.create({
    data: {
      email,
      firstName,
      lastName,
      password: hashedPassword,
    },
  });

  return {
    status: "created" as const,
    user: { email, firstName, lastName },
  };
}

export async function verifyUserService(input: VerifyUser) {
  const { email, otp } = input;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new ValidationError("User does not exist");

  const otpRes = await verifyOtp(email, otp, "auth");
  if (otpRes.status !== "verified") {
    throw new ValidationError(otpRes.message);
  }

  await prisma.user.update({
    where: { email },
    data: { isVerified: true },
  });

  return {
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
  };
}

export async function loginUserService(input: UserLogin) {
  const { email, password } = input;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new ValidationError("User does not exist");

  if (!user.isVerified) {
    return ensurePendingVerificationOtp(email, "login");
  }

  const isPasswordValid = await decryptPassword(password, user.password);
  if (!isPasswordValid) throw new ValidationError("Invalid credentials");

  const tokens = await issueSessionTokens(user);
  const { password: _password, ...publicUser } = user;

  return {
    status: "ok" as const,
    tokens,
    user: publicUser,
  };
}

export async function completeGoogleOAuthCallback(code: string) {
  const profile = await fetchGoogleProfile(code);
  const { user, created } = await findOrCreateGoogleUser(profile);

  const tokens = await issueSessionTokens(user);
  const ticket = crypto.randomBytes(32).toString("hex");
  const { password: _password, ...publicUser } = user;

  await redisClient.set(
    `oauth:ticket:${ticket}`,
    JSON.stringify({
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: publicUser,
    }),
    { EX: OAUTH_TICKET_TTL_SEC },
  );

  return { tokens, ticket, user, created };
}

export async function exchangeGoogleOAuthTicket(ticket: string) {
  // One use only: a replayed exchange finds nothing.
  const stored = await redisClient.getDel(`oauth:ticket:${ticket}`);
  if (!stored) {
    throw new ValidationError("Sign-in link expired. Please start again.");
  }

  return JSON.parse(stored) as {
    accessToken: string;
    refreshToken: string;
    user: unknown;
  };
}

export async function logoutUserService(userId: string) {
  await prisma.keyStore.delete({
    where: { client: userId },
  });
}

export async function forgotPasswordService(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new BadRequestError("Email is not registered");
  }
  const existingOtp = await redisClient.get(passwordResetOtpKey(email));
  if (existingOtp) {
    return {
      message: "Password reset OTP already sent to your email",
      status: "otp_already_sent" as const,
    };
  }
  await generatePasswordResetOtp(email, user.firstName);
  return {
    message: "Password reset code sent to your email",
    status: "otp_sent" as const,
  };
}

export async function resetPasswordService(input: {
  email: string;
  newPassword: string;
  otp: string;
}) {
  const { email, newPassword, otp } = input;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new BadRequestError("Email is not registered");
  }
  const isOtpValid = await verifyOtp(email, otp, "password-reset");
  if (isOtpValid.status !== "verified") {
    throw new BadRequestError(isOtpValid.message);
  }
  const hashedPassword = await hashPassword(newPassword);
  await prisma.user.update({
    where: { email },
    data: { password: hashedPassword },
  });
}

export async function refreshTokenService(
  refreshTokenBody: string,
  accessToken?: string,
): Promise<{
  tokens: { accessToken: string; refreshToken: string };
  user?: User;
  keyStore?: KeyStore;
}> {
  if (accessToken) {
    try {
      const payload = await validateToken(accessToken, tokenInfo.secret);
      validateTokenData(payload);
      return {
        tokens: {
          accessToken,
          refreshToken: refreshTokenBody,
        },
      };
    } catch {
      // Access token invalid or expired: proceed with refresh token.
    }
  }

  const payload = await validateToken(refreshTokenBody, tokenInfo.secret);
  validateTokenData(payload);

  const userWithKey = await prisma.user.findUnique({
    where: { id: payload.sub },
    include: { keyStore: true },
  });
  if (!userWithKey) throw new BadTokenError();

  const { keyStore, ...user } = userWithKey;
  if (
    !keyStore ||
    keyStore.secondaryKey !== payload.prm ||
    keyStore.status !== KeyStatus.ACTIVE
  ) {
    throw new BadTokenError("Invalid refresh token");
  }

  const tokens = await issueSessionTokens(user);
  return { tokens, user, keyStore };
}

export async function resendOtpService(input: ResendOtp) {
  const { email, purpose } = input;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new ValidationError("User does not exist");
  }
  if (purpose === "reset") {
    await generatePasswordResetOtp(email, user.firstName, true);
  } else {
    await generateOtp(email, "auth", true);
  }
}
