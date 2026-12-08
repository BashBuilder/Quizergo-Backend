import { Request, Response, NextFunction } from "express";
import eventEmitter from "../config/events.js";
import { handleFunctionError, ErrorCode } from "../lib/errors.js";
import { environment, googleOAuth } from "../config/config.js";
import {
  UserLogin,
  UserRegister,
  VerifyUser,
  ResendOtp,
  GoogleCallbackQuery,
  GoogleExchange,
} from "../models/auth.model.js";
import {
  buildGoogleAuthUrl,
  consumeOAuthState,
} from "../services/google-oauth.service.js";
import {
  completeGoogleOAuthCallback,
  exchangeGoogleOAuthTicket,
  forgotPasswordService,
  loginUserService,
  logoutUserService,
  refreshTokenService,
  registerUserService,
  resendOtpService,
  resetPasswordService,
  verifyUserService,
} from "../services/auth.service.js";
import Logger from "../core/Logger.js";

// Browser-facing OAuth flow: land the user back on the frontend, never on JSON.
const oauthRedirectUrl = (status: "success" | "failed", ticket?: string) => {
  const url = new URL(googleOAuth.successRedirectUrl);
  url.searchParams.set("oauth", status);
  if (ticket) url.searchParams.set("ticket", ticket);
  return url.toString();
};

const authCookieBase = () => ({
  httpOnly: true,
  sameSite: "strict" as const,
  secure: environment === "production",
});

const setAuthCookies = (
  res: Response,
  tokens: { accessToken: string; refreshToken: string },
) => {
  const base = authCookieBase();
  res
    .cookie("accessToken", tokens.accessToken, {
      ...base,
      maxAge: 24 * 60 * 60 * 1000,
    })
    .cookie("refreshToken", tokens.refreshToken, {
      ...base,
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });
};

const clearAuthCookies = (res: Response) => {
  const base = authCookieBase();
  res
    .cookie("accessToken", "", { ...base, maxAge: 0 })
    .cookie("refreshToken", "", { ...base, maxAge: 0 });
};

export const registerUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = await registerUserService(req.body as UserRegister);
    if (result.status === "pending_otp") {
      return res.status(403).json({
        success: false,
        message: result.message,
        code: ErrorCode.PENDING_OTP_VERIFICATION,
        status: "pending_otp_verification",
      });
    }
    res.status(201).json({
      message:
        "User created successfully. Otp sent to your email, verify to login",
    });
    eventEmitter.emit("user.created", result.user);
  } catch (error) {
    next(handleFunctionError(error));
  }
};

export const verifyUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user = await verifyUserService(req.body as VerifyUser);
    res.status(200).json({ message: "User verified successfully" });
    eventEmitter.emit("user.verified", user);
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
    const result = await loginUserService(req.body as UserLogin);
    if (result.status === "pending_otp") {
      return res.status(403).json({
        success: false,
        message: result.message,
        code: ErrorCode.PENDING_OTP_VERIFICATION,
        status: "pending_otp_verification",
      });
    }
    setAuthCookies(res, result.tokens);
    res.status(200).json({
      message: "User logged in successfully",
      accessToken: result.tokens.accessToken,
      refreshToken: result.tokens.refreshToken,
      user: result.user,
    });
  } catch (error) {
    next(handleFunctionError(error));
  }
};

export const googleAuth = async (
  _req: Request,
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

    const { tokens, ticket, user, created } =
      await completeGoogleOAuthCallback(code);

    setAuthCookies(res, tokens);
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
    const session = await exchangeGoogleOAuthTicket(ticket);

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
    await logoutUserService(req.user!.id);
    clearAuthCookies(res);
    res.status(200).json({ message: "User logged out successfully" });
  } catch (error) {
    next(handleFunctionError(error));
  }
};

export const getCurrentUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ message: "Unauthorized" });

    const { password: _password, ...publicUser } = user;
    return res.status(200).json({ user: publicUser });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = await forgotPasswordService(req.body.email);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    await resetPasswordService(req.body);
    res.status(200).json({ message: "Password reset successfully" });
  } catch (error) {
    next(error);
  }
};

export const refreshToken = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const accessToken = req.headers.authorization?.split(" ")[1];
    const { refreshToken: refreshTokenBody } = req.body;
    const result = await refreshTokenService(refreshTokenBody, accessToken);

    if (result.user) req.user = result.user;
    if (result.keyStore) req.keyStore = result.keyStore;

    res.status(200).json(result.tokens);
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
    await resendOtpService(req.body as ResendOtp);
    res.status(200).json({
      message: "OTP sent to your email",
    });
  } catch (error) {
    next(handleFunctionError(error));
  }
};
