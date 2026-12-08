import { EMAIL_LOGO_PNG_BASE64 } from "./email-logo.js";

export const APP_URL = "https://quizergo.online";
export const SUPPORT_EMAIL = "contact@quizergo.online";

/** Brand palette derived from the Quizergo icon (amber) and wordmark (slate ink). */
export const COLORS = {
  brand: "#F99521", // icon amber
  brandDeep: "#B45309", // amber, AA-contrast on white for links/accents
  brandTint: "#FFF4E5", // soft amber wash
  ink: "#1E293B", // wordmark slate
  text: "#334155",
  muted: "#64748B",
  border: "#E2E8F0",
  surface: "#FFFFFF",
  page: "#F1F5F9",
  panel: "#F8FAFC",
} as const;

export const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

const LOGO_CID = "quizergo-logo";

/**
 * Logo delivery: Gmail/Outlook block inline <svg> and remote images by default and
 * Gmail never renders SVG. We send a PNG rendered from assets/icon.svg as a CID
 * inline attachment, so it displays without a hosted URL or "load images" prompt.
 */
export const EMAIL_ATTACHMENTS = [
  {
    filename: "quizergo-logo.png",
    content: EMAIL_LOGO_PNG_BASE64,
    contentType: "image/png",
    contentId: LOGO_CID,
  },
];

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** Escape untrusted text before interpolating it into HTML. */
export const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch] ?? ch);

// --- Shared building blocks ------------------------------------------------

export const heading = (text: string): string =>
  `<h1 style="margin:0 0 12px; font-size:24px; line-height:1.3; font-weight:700; color:${COLORS.ink}; letter-spacing:-0.3px;">${text}</h1>`;

export const paragraph = (html: string, opts: { center?: boolean; muted?: boolean } = {}): string =>
  `<p style="margin:0 0 20px; font-size:16px; line-height:1.6; color:${opts.muted ? COLORS.muted : COLORS.text};${opts.center ? " text-align:center;" : ""}">${html}</p>`;

export const button = (label: string, href: string): string =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td style="border-radius:8px; background-color:${COLORS.ink};"><a href="${href}" style="display:inline-block; padding:14px 28px; font-size:16px; font-weight:600; color:#FFFFFF; text-decoration:none; border-radius:8px; font-family:${FONT_STACK};">${label}</a></td></tr></table>`;

export const codeBlock = (code: string): string =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;"><tr><td align="center" style="background-color:${COLORS.brandTint}; border:1px solid #FDDCAB; border-radius:12px; padding:24px 16px;"><span style="font-family:'SF Mono', SFMono-Regular, Menlo, Consolas, monospace; font-size:34px; line-height:1; font-weight:700; letter-spacing:10px; padding-left:10px; color:${COLORS.ink};">${code}</span></td></tr></table>`;

export const signOff = (): string =>
  `<p style="margin:0; font-size:15px; line-height:1.6; color:${COLORS.muted};">Best,<br /><strong style="color:${COLORS.ink};">The Quizergo Team</strong></p>`;

/** Shared responsive shell used by every Quizergo email. */
export function emailLayout({
  previewText,
  bodyHtml,
}: {
  previewText: string;
  bodyHtml: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="color-scheme" content="light" />
<meta name="supported-color-schemes" content="light" />
<title>Quizergo</title>
<style>
  @media only screen and (max-width:600px) {
    .qz-pad { padding-left:20px !important; padding-right:20px !important; }
    .qz-outer { padding:16px 8px !important; }
  }
</style>
</head>
<body style="margin:0; padding:0; background-color:${COLORS.page}; font-family:${FONT_STACK}; color:${COLORS.text};">
  <div style="display:none; max-height:0; overflow:hidden; opacity:0; mso-hide:all; font-size:1px; line-height:1px; color:${COLORS.page};">${escapeHtml(previewText)}</div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${COLORS.page};">
    <tr>
      <td align="center" class="qz-outer" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px; background-color:${COLORS.surface}; border:1px solid ${COLORS.border}; border-top:4px solid ${COLORS.brand}; border-radius:12px;">

          <tr>
            <td class="qz-pad" style="padding:28px 40px 20px;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="vertical-align:middle; padding-right:10px;"><img src="cid:${LOGO_CID}" width="40" height="40" alt="Quizergo" style="display:block; border:0; width:40px; height:40px;" /></td>
                  <td style="vertical-align:middle; font-size:22px; font-weight:700; color:${COLORS.ink}; letter-spacing:-0.4px;">Quizergo</td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td class="qz-pad" style="padding:8px 40px 36px;">
              ${bodyHtml}
            </td>
          </tr>

          <tr>
            <td class="qz-pad" style="padding:20px 40px 28px; border-top:1px solid ${COLORS.border}; background-color:${COLORS.panel}; border-radius:0 0 12px 12px;">
              <p style="margin:0 0 6px; font-size:13px; line-height:1.5; color:${COLORS.muted};">Questions? Write to <a href="mailto:${SUPPORT_EMAIL}" style="color:${COLORS.brandDeep}; text-decoration:underline;">${SUPPORT_EMAIL}</a></p>
              <p style="margin:0; font-size:12px; line-height:1.5; color:${COLORS.muted};">&copy; ${new Date().getFullYear()} Quizergo. All rights reserved.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
