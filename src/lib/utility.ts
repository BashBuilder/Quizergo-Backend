import bcrypt from "bcrypt";
import redisClient from "../cache/index.js";
import { sendOTPEmail, sendPasswordResetEmail } from "./resend.js";
import { randomInt } from "crypto";
import "dotenv/config";
import {
  InternalServerError,
  TooManyRequestsError,
  ValidationError,
} from "./errors.js";

// Default cooldown period before allowing OTP regeneration (60 seconds)
const OTP_REGENERATION_COOLDOWN_MS = 60 * 1000;

function isOtpWithinCooldown(existingOtpData: string): boolean {
  try {
    const parsed = JSON.parse(existingOtpData);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "otp" in parsed &&
      "createdAt" in parsed
    ) {
      const elapsed = Date.now() - (parsed as { createdAt: number }).createdAt;
      return elapsed < OTP_REGENERATION_COOLDOWN_MS;
    }
  } catch {
    // Legacy format (plain OTP string) - no timestamp
  }
  return false;
}

export const generateOtp = async (
  email: string,
  action: string,
  allowResend = false,
) => {
  const key = `otp:${action}:${email}`;
  const existingOtpData = await redisClient.get(key);
  if (existingOtpData) {
    if (isOtpWithinCooldown(existingOtpData)) {
      throw new TooManyRequestsError(
        "OTP already sent. Please wait before requesting a new one.",
      );
    }
    if (!allowResend) {
      throw new TooManyRequestsError(
        "User already has a pending verification. Please verify or wait for OTP to expire.",
      );
    }
    await redisClient.del(key);
  }
  const otp = randomInt(100000, 1000000).toString();
  await redisClient.set(key, JSON.stringify({ otp, createdAt: Date.now() }), {
    EX: 7200,
  });
  await sendOTPEmail(email, otp);
  return otp;
};

// Password reset OTP lives under its own key so it never collides with the signup OTP.
export const passwordResetOtpKey = (email: string) =>
  `otp:password-reset:${email}`;

export const generatePasswordResetOtp = async (
  email: string,
  name: string,
  allowResend = false,
) => {
  const key = passwordResetOtpKey(email);
  const existingOtpData = await redisClient.get(key);
  if (existingOtpData) {
    if (!allowResend) {
      throw new TooManyRequestsError(
        "Password reset OTP already sent. Please use the OTP in your email.",
      );
    }
    if (isOtpWithinCooldown(existingOtpData)) {
      throw new TooManyRequestsError(
        "OTP already sent. Please wait before requesting a new one.",
      );
    }
    await redisClient.del(key);
  }
  const otp = randomInt(100000, 1000000).toString();
  await redisClient.set(key, JSON.stringify({ otp, createdAt: Date.now() }), {
    EX: 600,
  });
  await sendPasswordResetEmail(email, name, otp);
  return otp;
};

export const verifyOtp = async (email: string, otp: string, action: string) => {
  try {
    const key = `otp:${action}:${email}`;
    const storedOtpData = await redisClient.get(key);
    if (!storedOtpData) {
      // Only the signup flow auto-sends a fresh OTP; other flows must ask for a resend.
      if (action !== "auth") {
        return {
          message: "OTP expired. Please request a new one.",
          status: "expired",
        };
      }
      await generateOtp(email, action);
      return {
        message: "OTP expired. A new OTP has been sent to your email.",
        status: "expired",
      };
    }
    let otpValue: string | null = null;
    try {
      const parsed = JSON.parse(storedOtpData);
      if (typeof parsed === "object" && parsed !== null && "otp" in parsed) {
        otpValue = (parsed as { otp: string }).otp as string;
      }
    } catch {
      // Legacy format: plain string
      otpValue = storedOtpData as string;
    }
    if (otpValue === otp) {
      await redisClient.del(key); // OTP is valid, remove it from cache
      return {
        message: "OTP verified successfully",
        status: "verified",
      };
    }
    return {
      message: "Invalid OTP",
      status: "invalid",
    };
  } catch (error: any) {
    throw new Error(error?.message || "Failed to verify OTP");
  }
};

export const hashPassword = async (password: string) => {
  try {
    const saltRounds = 10;
    return await bcrypt.hash(password, saltRounds);
  } catch (error) {
    throw new InternalServerError("Failed to hash password");
  }
};

export const decryptPassword = async (password: string, hash: string) => {
  try {
    return await bcrypt.compare(password, hash);
  } catch (error) {
    throw new ValidationError("Failed to compare password");
  }
};
