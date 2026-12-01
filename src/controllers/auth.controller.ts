import { Request, Response, NextFunction } from "express";
import { prisma } from "../config/prisma.js";
import {
  decryptPassword,
  generateOtp,
  generatePasswordResetOtp,
  hashPassword,
  passwordResetOtpKey,
  verifyOtp,
} from "../lib/utility.js";
import eventEmitter from "../config/events.js";
import redisClient from "../cache/index.js";
import {
  BadRequestError,
  BadTokenError,
  handleFunctionError,
  ValidationError,
  ErrorCode,
} from "../lib/errors.js";
import crypto from "node:crypto";
import { saveUserToken } from "./keystore.controller.js";
import { createTokens, validateToken, validateTokenData } from "../lib/jwt.js";
import { environment, googleOAuth, tokenInfo } from "../config/config.js";
import {
  UserLogin,
  UserRegister,
  VerifyUser,
  ResendOtp,
  GoogleCallbackQuery,
  GoogleExchange,
} from "../models/auth.model.js";
import { KeyStatus } from "../generated/prisma/enums.js";
import {
  buildGoogleAuthUrl,
  consumeOAuthState,
  fetchGoogleProfile,
  findOrCreateGoogleUser,
} from "../services/google-oauth.service.js";
import Logger from "../core/Logger.js";

// Browser-facing OAuth flow: land the user back on the frontend, never on JSON.
// The ticket is the only way the frontend can see the tokens: the cookies are
// httpOnly and the access token is a bearer token, not a cookie session.
const OAUTH_TICKET_TTL_SEC = 120;

const oauthRedirectUrl = (status: "success" | "failed", ticket?: string) => {
  const url = new URL(googleOAuth.successRedirectUrl);
  url.searchParams.set("oauth", status);
  if (ticket) url.searchParams.set("ticket", ticket);
  return url.toString();
};

const setAuthCookies = (
  res: Response,
  tokens: { accessToken: string; refreshToken: string },
) => {
  res
    .cookie("accessToken", tokens.accessToken, {
      httpOnly: true,
      sameSite: "strict",
      secure: environment === "production",
      maxAge: 24 * 60 * 60 * 1000,
    })
    .cookie("refreshToken", tokens.refreshToken, {
      httpOnly: true,
      sameSite: "strict",
      secure: environment === "production",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });
};

export const registerUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email, firstName, lastName, password } = req.body as UserRegister;
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      if (!user.isVerified) {
        // Check if OTP already exists in Redis for this user
        const existingOtp = await redisClient.get(`otp:auth:${email}`);
        if (existingOtp) {
          return res.status(403).json({
            success: false,
            message: "OTP verification pending. Please verify your email.",
            code: ErrorCode.PENDING_OTP_VERIFICATION,
            status: "pending_otp_verification",
          });
        }
        // Generate new OTP and send it
        await generateOtp(email, "auth");
        return res.status(403).json({
          success: false,
          message: "OTP sent to your email. Please verify to complete registration.",
          code: ErrorCode.PENDING_OTP_VERIFICATION,
          status: "pending_otp_verification",
        });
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
    res.status(201).json({
      message:
        "User created successfully. Otp sent to your email, verify to login",
    });
    eventEmitter.emit("user.created", { email, firstName, lastName });
  } catch (error: any) {
    next(handleFunctionError(error));
  }
};

export const verifyUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email, otp } = req.body as VerifyUser;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new ValidationError("User does not exist");
    const otpRes = await verifyOtp(email, otp, "auth");
    if (!(otpRes.status === "verified")) {
      throw new ValidationError(otpRes.message);
    }
    await prisma.user.update({
      where: { email },
      data: { isVerified: true },
    });
    res.status(200).json({ message: "User verified successfully" });
    eventEmitter.emit("user.verified", {
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
    });
  } catch (error) {
    next(handleFunctionError(error));
  }
};

export const loginUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email, password } = req.body as UserLogin;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new ValidationError("User does not exist");
    if (!user.isVerified) {
      // Check if OTP already exists in Redis for this user
      const existingOtp = await redisClient.get(`otp:auth:${email}`);
      if (existingOtp) {
        // Return 403 with status for frontend to navigate to verification page
        return res.status(403).json({
          success: false,
          message: "OTP verification pending. Please verify your email.",
          code: ErrorCode.PENDING_OTP_VERIFICATION,
          status: "pending_otp_verification",
        });
      }
      // Generate new OTP and send it
      await generateOtp(email, "auth");
      return res.status(403).json({
        success: false,
        message: "OTP sent to your email. Please verify to complete login.",
        code: ErrorCode.PENDING_OTP_VERIFICATION,
        status: "pending_otp_verification",
      });
    }
    const isPasswordValid = await decryptPassword(password, user.password);
    if (!isPasswordValid) throw new ValidationError("Invalid credentials");

    const { password: userPassword, ...rest } = user;
    const keys = await redisClient.keys(`refresh:${user.id}:*`);
    if (keys.length > 0) {
      await redisClient.del(keys);
    }

    const accessTokenKey = crypto.randomBytes(64).toString("hex");
    const refreshTokenKey = crypto.randomBytes(64).toString("hex");

    await saveUserToken(user, accessTokenKey, refreshTokenKey);
    const tokens = await createTokens(user, accessTokenKey, refreshTokenKey);

    res
      .status(200)
      .cookie("accessToken", tokens.accessToken, {
        httpOnly: true,
        sameSite: "strict",
        secure: environment === "production",
        maxAge: 24 * 60 * 60 * 1000,
      })
      .cookie("refreshToken", tokens.refreshToken, {
        httpOnly: true,
        sameSite: "strict",
        secure: environment === "production",
        maxAge: 30 * 24 * 60 * 60 * 1000,
      })
      .json({
        message: "User logged in successfully",
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        user: rest,
      });
  } catch (error) {
    next(handleFunctionError(error));
  }
};

export const googleAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const url = await buildGoogleAuthUrl();
    res.redirect(302, url);
  } catch (error) {
    next(handleFunctionError(error));
  }
};

export const googleAuthCallback = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { code, state, error: oauthError } = req.query as GoogleCallbackQuery;
    if (oauthError || !code || !state) {
      return res.redirect(302, oauthRedirectUrl("failed"));
    }
    if (!(await consumeOAuthState(state))) {
      Logger.warn("Google OAuth callback rejected: invalid or expired state");
      return res.redirect(302, oauthRedirectUrl("failed"));
    }

    const profile = await fetchGoogleProfile(code);
    const { user, created } = await findOrCreateGoogleUser(profile);

    const keys = await redisClient.keys(`refresh:${user.id}:*`);
    if (keys.length > 0) await redisClient.del(keys);

    const accessTokenKey = crypto.randomBytes(64).toString("hex");
    const refreshTokenKey = crypto.randomBytes(64).toString("hex");
    await saveUserToken(user, accessTokenKey, refreshTokenKey);
    const tokens = await createTokens(user, accessTokenKey, refreshTokenKey);

    setAuthCookies(res, tokens);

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

    res.redirect(302, oauthRedirectUrl("success", ticket));
    if (created) {
      eventEmitter.emit("user.created", {
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      });
    }
  } catch (error) {
    Logger.error(
      `Google OAuth callback failed: ${error instanceof Error ? error.message : "unknown error"}`,
    );
    try {
      res.redirect(302, oauthRedirectUrl("failed"));
    } catch {
      next(handleFunctionError(error));
    }
  }
};

export const googleExchange = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { ticket } = req.body as GoogleExchange;
    // One use only: a replayed exchange finds nothing.
    const stored = await redisClient.getDel(`oauth:ticket:${ticket}`);
    if (!stored) {
      throw new ValidationError("Sign-in link expired. Please start again.");
    }

    const session = JSON.parse(stored) as {
      accessToken: string;
      refreshToken: string;
      user: unknown;
    };

    res.status(200).json({
      message: "User logged in successfully",
      ...session,
    });
  } catch (error) {
    next(handleFunctionError(error));
  }
};

export const logoutUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = req.user?.id;
    await prisma.keyStore.delete({
      where: {
        client: userId!,
      },
    });
    res
      .status(200)
      .cookie("accessToken", "", {
        httpOnly: true,
        sameSite: "strict",
        secure: environment === "production",
        maxAge: 0,
      })
      .cookie("refreshToken", "", {
        httpOnly: true,
        sameSite: "strict",
        secure: environment === "production",
        maxAge: 0,
      })
      .json({ message: "User logged out successfully" });
  } catch (error: any) {
    next(handleFunctionError(error));
  }
};

export const getCurrentUser = async (req: Request, res: Response) => {
  try {
    const user = req.user;
    return res.status(200).json({ user });
  } catch (error: any) {
    res.status(500).json({
      message: error?.message || "An error occurred while fetching user data",
    });
  }
};

export const forgotPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new BadRequestError("Email is not registered");
    }
    const existingOtp = await redisClient.get(passwordResetOtpKey(email));
    if (existingOtp) {
      return res.status(200).json({
        message: "Password reset OTP already sent to your email",
        status: "otp_already_sent",
      });
    }
    await generatePasswordResetOtp(email, user.firstName);
    res.status(200).json({
      message: "Password reset code sent to your email",
      status: "otp_sent",
    });
  } catch (error: any) {
    next(error);
  }
};

export const resetPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email, newPassword, otp } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new BadRequestError("Email is not registered");
    }
    const isOtpValid = await verifyOtp(email, otp, "password-reset");
    if (!(isOtpValid.status === "verified")) {
      throw new BadRequestError(isOtpValid.message);
    }
    const hashedPassword = await hashPassword(newPassword);
    await prisma.user.update({
      where: { email },
      data: { password: hashedPassword },
    });
    res.status(200).json({ message: "Password reset successfully" });
  } catch (error: any) {
    next(error);
  }
};

export const refreshToken = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const accessToken = req?.headers?.authorization?.split(" ")[1];
    const { refreshToken: refreshTokenBody } = req.body;

    if (accessToken) {
      try {
        const payload = await validateToken(accessToken, tokenInfo.secret);
        validateTokenData(payload);

        return res.status(200).json({
          accessToken,
          refreshToken: refreshTokenBody,
        });
      } catch {}
    }

    const payload = await validateToken(refreshTokenBody, tokenInfo.secret);
    validateTokenData(payload);
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
    });
    if (!user) throw new BadTokenError();

    const keyStore = await prisma.keyStore.findUnique({
      where: {
        client: payload.sub,
        secondaryKey: payload.prm,
        status: KeyStatus.ACTIVE,
      },
    });
    if (!keyStore) throw new BadTokenError("Invalid refresh token");

    // Generate new tokens
    const accessTokenKey = crypto.randomBytes(64).toString("hex");
    const refreshTokenKey = crypto.randomBytes(64).toString("hex");

    await saveUserToken(user, accessTokenKey, refreshTokenKey);
    const tokens = await createTokens(user, accessTokenKey, refreshTokenKey);

    // Set new cookies on the same response
    // res
    //   .cookie("accessToken", tokens.accessToken, {
    //     httpOnly: true,
    //     sameSite: "strict",
    //     secure: environment === "production",
    //     maxAge: 24 * 60 * 60 * 1000,
    //   })
    //   .cookie("refreshToken", tokens.refreshToken, {
    //     httpOnly: true,
    //     sameSite: "strict",
    //     secure: environment === "production",
    //     maxAge: 30 * 24 * 60 * 60 * 1000,
    // });

    req.user = user;
    req.keyStore = keyStore;

    res.status(200).json(tokens);
  } catch (error) {
    next(error);
  }
};

export const resendOtp = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email, purpose } = req.body as ResendOtp;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new ValidationError("User does not exist");
    }
    if (purpose === "reset") {
      await generatePasswordResetOtp(email, user.firstName, true);
    } else {
      await generateOtp(email, "auth", true);
    }
    res.status(200).json({
      message: "OTP sent to your email",
    });
  } catch (error: any) {
    next(handleFunctionError(error));
  }
};
