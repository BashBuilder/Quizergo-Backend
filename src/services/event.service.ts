import eventEmitter from "../config/events.js";
import Logger from "../core/Logger.js";
import { sendWelcomeEmail } from "../lib/resend.js";

eventEmitter.on("question.fetched", async (payload) => {
  Logger.info("Fetched questions from database", {
    subject: payload?.subject,
    count: Array.isArray(payload?.data) ? payload.data.length : 0,
  });
});

// Email Events
eventEmitter.on("user.verified", async (data) => {
  try {
    await sendWelcomeEmail(data.email, data.firstName);
  } catch (error) {
    Logger.error("Failed to send welcome email", error);
  }
});
