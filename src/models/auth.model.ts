import z from "zod";

export const userLoginSchema = z.object({
  email: z.email("Email not valid"),
  password: z.string("Password is required").min(1, "Password is required"),
});

export type UserLogin = z.infer<typeof userLoginSchema>;

export const userRegisterSchema = z
  .object({
    email: z.email("Email not valid"),
    firstName: z
      .string("First name is required")
      .min(1, "First name is required"),
    lastName: z.string("Last name is required").min(1, "Last name is required"),
    password: z
      .string("Password is required")
      .min(5, "Password not strong enough"),
    confirmPassword: z
      .string("Confirm password is required")
      .min(1, "Confirm password is required"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type UserRegister = z.infer<typeof userRegisterSchema>;

export const verifyUserSchema = z.object({
  email: z.email("Email not valid"),
  otp: z.string("Otp is required").min(1, "Otp is required"),
});

export type VerifyUser = z.infer<typeof verifyUserSchema>;

export const userForgotPasswordSchema = z.object({
  email: z.email("Email not valid"),
});

export type UserForgotPassword = z.infer<typeof userForgotPasswordSchema>;

export const userResetPasswordSchema = z
  .object({
    email: z.email("Email not valid"),
    otp: z.string("Otp is required").min(1, "Otp is required"),
    newPassword: z
      .string("New password is required")
      .min(5, "Password not strong enough"),
    confirmPassword: z
      .string("Confirm new password is required")
      .min(1, "Confirm new password is required"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required"),
});

export const ResendOtpschema = z.object({
  email: z.email("Email not valid"),
  // Optional so existing signup-verification callers keep working; "reset" targets the password-reset OTP.
  purpose: z.enum(["verify", "reset"]).optional(),
});

export type ResendOtp = z.infer<typeof ResendOtpschema>;

// Google redirects back with code+state, or error when the user declines.
export const googleCallbackSchema = z.object({
  code: z.string().min(1).optional(),
  state: z.string().min(1).optional(),
  error: z.string().optional(),
});

export type GoogleCallbackQuery = z.infer<typeof googleCallbackSchema>;

// The browser cannot read the httpOnly cookie the callback sets, so it trades
// a short-lived one-time ticket for the same token pair a password login gets.
export const googleExchangeSchema = z.object({
  ticket: z.string("Ticket is required").min(1, "Ticket is required"),
});

export type GoogleExchange = z.infer<typeof googleExchangeSchema>;

export type UserResetPassword = z.infer<typeof userResetPasswordSchema>;
