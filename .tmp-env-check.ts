import "dotenv/config";
import { googleOAuth as c } from "./src/config/config.js";
console.log("GOOGLE_CALLBACK_URL:", JSON.stringify(c.callbackUrl));
console.log("GOOGLE_CALLBACK_URL length:", c.callbackUrl.length);
console.log("GOOGLE_CALLBACK_URL trimmed:", JSON.stringify((process.env.GOOGLE_CALLBACK_URL || "").trim()));
console.log("GOOGLE_CALLBACK_URL trimmed length:", (process.env.GOOGLE_CALLBACK_URL || "").trim().length);
