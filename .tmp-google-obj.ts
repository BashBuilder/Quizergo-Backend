import "dotenv/config";
import { googleOAuth } from "./src/config/config.js";

console.log("clientId:", !!googleOAuth.clientId, "value:", googleOAuth.clientId);
console.log("clientSecret:", !!googleOAuth.clientSecret, "value:", googleOAuth.clientSecret);
console.log("callback:", !!googleOAuth.callbackUrl, "value:", googleOAuth.callbackUrl);
console.log("successRedirect:", !!googleOAuth.successRedirectUrl, "value:", googleOAuth.successRedirectUrl);
