import { beforeEach, describe, expect, it, vi } from "vitest";

const { sendMock, loggerErrorMock } = vi.hoisted(() => ({
  sendMock: vi.fn(),
  loggerErrorMock: vi.fn(),
}));

vi.mock("../src/config/resend.js", () => ({
  resend: { emails: { send: sendMock } },
  RESEND_CONTACT_EMAIL: "support@quizergo.online",
}));

vi.mock("../src/core/Logger.js", () => ({
  default: {
    error: loggerErrorMock,
    info: vi.fn(),
    warn: vi.fn(),
  },
}));

import {
  forwardContactEmail,
  sendOTPEmail,
  sendPasswordResetEmail,
  sendWelcomeEmail,
} from "../src/lib/resend.js";
import { EMAIL_ATTACHMENTS, escapeHtml } from "../src/lib/email-layout.js";

describe("Quizergo email templates", () => {
  beforeEach(() => {
    sendMock.mockReset();
    loggerErrorMock.mockReset();
    sendMock.mockResolvedValue({ data: { id: "email_123" }, error: null });
  });

  it("attaches the Quizergo PNG logo as an inline CID attachment in every email", async () => {
    await sendWelcomeEmail("ada@example.com", "Ada");

    expect(sendMock).toHaveBeenCalledTimes(1);
    const payload = sendMock.mock.calls[0]?.[0];
    expect(payload.to).toBe("ada@example.com");
    expect(payload.subject).toBe("Welcome to Quizergo!");
    expect(payload.html).toContain('src="cid:quizergo-logo"');
    expect(payload.html).toContain("Welcome, Ada!");
    expect(payload.html).toContain("Start practicing");
    expect(payload.attachments).toEqual(EMAIL_ATTACHMENTS);
    expect(payload.attachments[0]).toMatchObject({
      filename: "quizergo-logo.png",
      contentType: "image/png",
      contentId: "quizergo-logo",
    });
    expect(Buffer.from(payload.attachments[0].content, "base64").subarray(0, 4).toString("hex")).toBe(
      "89504e47",
    );
  });

  it("renders OTP verification email with code block and CID logo", async () => {
    await sendOTPEmail("student@example.com", "482910");

    const payload = sendMock.mock.calls[0]?.[0];
    expect(payload.to).toBe("student@example.com");
    expect(payload.subject).toBe("Your Quizergo verification code");
    expect(payload.html).toContain("Verify your email");
    expect(payload.html).toContain("482910");
    expect(payload.html).toContain('src="cid:quizergo-logo"');
  });

  it("renders password reset email with user name and OTP", async () => {
    await sendPasswordResetEmail("student@example.com", "Chidi", "930145");

    const payload = sendMock.mock.calls[0]?.[0];
    expect(payload.to).toBe("student@example.com");
    expect(payload.subject).toBe("Reset your Quizergo password");
    expect(payload.html).toContain("Reset your password");
    expect(payload.html).toContain("Chidi");
    expect(payload.html).toContain("930145");
    expect(payload.html).toContain('src="cid:quizergo-logo"');
  });

  it("renders contact forward email with avatar fallback and escapes untrusted HTML", async () => {
    await forwardContactEmail(
      "user@example.com",
      "Help with exam",
      "Hello <script>alert(1)</script> & thanks",
      "Ada Lovelace",
    );

    const payload = sendMock.mock.calls[0]?.[0];
    expect(payload.to).toBe("support@quizergo.online");
    expect(payload.subject).toBe("[Quizergo] Help with exam");
    expect(payload.html).toContain("AL");
    expect(payload.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt; &amp; thanks");
    expect(payload.html).not.toContain("<script>");
  });

  it("renders http(s) avatar URL when provided and rejects non-http protocols", async () => {
    await forwardContactEmail(
      "user@example.com",
      "Avatar test",
      "Message body",
      "Ada Lovelace",
      "https://example.com/avatar.png",
    );
    expect(sendMock.mock.calls[0]?.[0].html).toContain('src="https://example.com/avatar.png"');

    await forwardContactEmail(
      "user@example.com",
      "Bad avatar",
      "Message body",
      "Ada Lovelace",
      "javascript:alert(1)",
    );
    expect(sendMock.mock.calls[1]?.[0].html).not.toContain("javascript:");
    expect(sendMock.mock.calls[1]?.[0].html).toContain("AL");
  });

  it("escapes HTML entities correctly", () => {
    expect(escapeHtml(`a & <b> "c" 'd'`)).toBe("a &amp; &lt;b&gt; &quot;c&quot; &#39;d&#39;");
  });

  it("logs and rethrows a clean error when Resend fails", async () => {
    sendMock.mockRejectedValueOnce(new Error("network down"));
    await expect(sendOTPEmail("fail@example.com", "123456")).rejects.toThrow(
      "Failed to send OTP email",
    );
    expect(loggerErrorMock).toHaveBeenCalledWith("Failed to send OTP email", expect.any(Error));
  });
});
