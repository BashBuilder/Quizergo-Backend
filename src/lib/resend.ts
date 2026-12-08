import Logger from "../core/Logger.js";
import { resend, RESEND_CONTACT_EMAIL } from "../config/resend.js";
import {
  APP_URL,
  COLORS,
  EMAIL_ATTACHMENTS,
  FONT_STACK,
  button,
  codeBlock,
  emailLayout,
  escapeHtml,
  heading,
  paragraph,
  signOff,
} from "./email-layout.js";

const FROM = "Quizergo <contact@quizergo.online>";

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

/** Avatar image when a valid http(s) URL is given, otherwise an initials badge. */
function renderAvatar(avatarUrl: string | undefined, name: string, size = 48): string {
  if (avatarUrl && /^https?:\/\//i.test(avatarUrl)) {
    return `<img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(name)}" width="${size}" height="${size}" style="display:block; border:0; width:${size}px; height:${size}px; border-radius:50%;" />`;
  }
  return `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" width="${size}" height="${size}" style="width:${size}px; height:${size}px; border-radius:50%; background-color:${COLORS.brandTint}; color:${COLORS.brandDeep}; font-family:${FONT_STACK}; font-weight:700; font-size:${Math.round(size * 0.36)}px;">${escapeHtml(getInitials(name))}</td></tr></table>`;
}

/** Send a branded email; the logo is attached inline (CID). */
async function sendBranded(options: {
  from?: string;
  to: string;
  subject: string;
  previewText: string;
  bodyHtml: string;
  errorMessage: string;
}): Promise<void> {
  try {
    await resend.emails.send({
      from: options.from ?? FROM,
      to: options.to,
      subject: options.subject,
      html: emailLayout({ previewText: options.previewText, bodyHtml: options.bodyHtml }),
      attachments: EMAIL_ATTACHMENTS,
    });
  } catch (error) {
    Logger.error(options.errorMessage, error);
    throw new Error(options.errorMessage);
  }
}

// --- Welcome email ---------------------------------------------------------

export const sendWelcomeEmail = async (email: string, name: string) => {
  const safeName = escapeHtml(name);
  await sendBranded({
    to: email,
    subject: "Welcome to Quizergo!",
    previewText: `Welcome to Quizergo, ${name}. Let's get you exam-ready.`,
    errorMessage: "Failed to send welcome email",
    bodyHtml: [
      heading(`Welcome, ${safeName}!`),
      paragraph(
        "You're all set. Quizergo gives you authentic past questions, timed mock exams, and instant feedback on every attempt, so you can walk into your next exam prepared.",
      ),
      button("Start practicing", APP_URL),
      signOff(),
    ].join("\n"),
  });
};

// --- OTP email -------------------------------------------------------------

export const sendOTPEmail = async (email: string, otp: string) => {
  await sendBranded({
    to: email,
    subject: "Your Quizergo verification code",
    previewText: `Your verification code is ${otp}`,
    errorMessage: "Failed to send OTP email",
    bodyHtml: [
      heading("Verify your email"),
      paragraph("Enter this code to confirm it's really you. It expires in 10 minutes."),
      codeBlock(escapeHtml(otp)),
      paragraph("Didn't request this code? You can safely ignore this email.", { muted: true }),
      signOff(),
    ].join("\n"),
  });
};

// --- Contact forward email -------------------------------------------------

export const forwardContactEmail = async (
  email: string,
  subject: string,
  message: string,
  senderName?: string,
  avatarUrl?: string,
) => {
  const displayName = senderName || email;

  await sendBranded({
    from: "Quizergo Contact <contact@quizergo.online>",
    to: RESEND_CONTACT_EMAIL,
    subject: `[Quizergo] ${subject}`,
    previewText: `New contact message from ${displayName} (${email})`,
    errorMessage: "Failed to send contact email",
    bodyHtml: [
      heading("New contact message"),
      `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px;"><tr>
        <td style="vertical-align:middle; padding-right:14px;">${renderAvatar(avatarUrl, displayName)}</td>
        <td style="vertical-align:middle;">
          <div style="font-size:16px; font-weight:600; color:${COLORS.ink};">${escapeHtml(displayName)}</div>
          <div style="font-size:14px; color:${COLORS.muted};">${escapeHtml(email)}</div>
        </td>
      </tr></table>`,
      `<div style="background-color:${COLORS.panel}; border:1px solid ${COLORS.border}; border-left:4px solid ${COLORS.brand}; border-radius:8px; padding:16px 20px; margin:0 0 24px; font-size:15px; line-height:1.6; color:${COLORS.text}; white-space:pre-wrap;">${escapeHtml(message)}</div>`,
      signOff(),
    ].join("\n"),
  });
};

// --- Password reset email --------------------------------------------------

export const sendPasswordResetEmail = async (email: string, name: string, otp: string) => {
  await sendBranded({
    to: email,
    subject: "Reset your Quizergo password",
    previewText: `Your password reset code is ${otp}`,
    errorMessage: "Failed to send password reset email",
    bodyHtml: [
      heading("Reset your password"),
      paragraph(
        `Hi ${escapeHtml(name)}, we received a request to reset your password. Enter this code to set a new one. It expires in 10 minutes.`,
      ),
      codeBlock(escapeHtml(otp)),
      paragraph("Didn't request this? You can safely ignore this email. Your password won't change.", {
        muted: true,
      }),
      signOff(),
    ].join("\n"),
  });
};
