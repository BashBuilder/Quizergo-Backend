import { Router } from "express";
import * as authController from "../controllers/auth.controller.js";
import { throttleNetwork } from "../middleware/throttle.middleware.js";
import validateRequest, { ValidationSource } from "../helper/validator.js";
import {
  userForgotPasswordSchema,
  userLoginSchema,
  userRegisterSchema,
  verifyUserSchema,
  userResetPasswordSchema,
  RefreshTokenSchema,
  ResendOtpschema,
  googleCallbackSchema,
  googleExchangeSchema,
} from "../models/auth.model.js";
import requireAuth from "../middleware/auth.middleware.js";

const authRoutes: Router = Router();

authRoutes
  .route("/register")
  .post(
    throttleNetwork("register", 5, 3600),
    validateRequest(userRegisterSchema, ValidationSource.BODY),
    authController.registerUser,
  );
authRoutes
  .route("/verify")
  .post(
    throttleNetwork("verify", 5, 3600),
    validateRequest(verifyUserSchema, ValidationSource.BODY),
    authController.verifyUser,
  );

authRoutes
  .route("/login")
  .post(
    throttleNetwork("login", 5, 3600),
    validateRequest(userLoginSchema, ValidationSource.BODY),
    authController.loginUser,
  );

authRoutes
  .route("/google")
  .get(throttleNetwork("google-oauth", 10, 60), authController.googleAuth);
authRoutes
  .route("/google/callback")
  .get(
    throttleNetwork("google-oauth-callback", 10, 60),
    validateRequest(googleCallbackSchema, ValidationSource.QUERY),
    authController.googleAuthCallback,
  );

authRoutes
  .route("/google/exchange")
  .post(
    throttleNetwork("google-oauth-exchange", 10, 60),
    validateRequest(googleExchangeSchema, ValidationSource.BODY),
    authController.googleExchange,
  );

authRoutes.route("/me").get(requireAuth, authController.getCurrentUser);
authRoutes.route("/logout").post(requireAuth, authController.logoutUser);

authRoutes
  .route("/forgot-password")
  .post(
    throttleNetwork("forgot-password", 5, 3600),
    validateRequest(userForgotPasswordSchema, ValidationSource.BODY),
    authController.forgotPassword,
  );

authRoutes
  .route("/reset-password")
  .post(
    throttleNetwork("reset-password", 5, 3600),
    validateRequest(userResetPasswordSchema, ValidationSource.BODY),
    authController.resetPassword,
  );

authRoutes
  .route("/refresh")
  .post(
    throttleNetwork("refresh", 5, 3600),
    validateRequest(RefreshTokenSchema, ValidationSource.BODY),
    authController.refreshToken,
  );

authRoutes
  .route("/resend-otp")
  .post(
    throttleNetwork("resend-otp", 3, 120),
    validateRequest(ResendOtpschema, ValidationSource.BODY),
    authController.resendOtp,
  );

export default authRoutes;
