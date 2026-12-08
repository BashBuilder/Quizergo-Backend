import { Router } from "express";
import { resend } from "../config/resend.js";
import { forwardContactEmail } from "../lib/resend.js";
import Logger from "../core/Logger.js";

export const webhookRoutes: Router = Router();

webhookRoutes.post("/resend", async (req, res) => {
  try {
    const event = req.body;
    res.status(200).json({ received: true });
    const email = event.data;
    const { data } = await resend.emails.receiving.get(email.email_id);

    // Extract sender name from email "from" field (e.g., "John Doe <john@example.com>")
    const fromMatch = email.from.match(/^"?([^"<]+)"?\s*<(.+)>$/);
    const senderName = fromMatch ? fromMatch[1].trim() : email.from;
    const senderEmail = fromMatch ? fromMatch[2].trim() : email.from;

    // Resend webhook may include avatar URL in headers or we can use a gravatar fallback
    const avatarUrl = `https://www.gravatar.com/avatar/${Buffer.from(senderEmail.toLowerCase().trim()).toString("hex")}?d=mp&s=96`;

    await forwardContactEmail(senderEmail, data?.subject || "", data?.text || "", senderName, avatarUrl);
  } catch (error) {
    Logger.error("Failed to process Resend webhook", error);
  }
});
