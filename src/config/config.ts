import "dotenv/config";

export const logDirectory = process.env.LOG_DIRECTORY || "logs";
export const environment = process.env.NODE_ENV || "development";

// token
export const tokenInfo = {
  accessTokenValidity:
    parseInt(process.env.ACCESS_TOKEN_VALIDITY_SEC || "") || 3600,
  refreshTokenValidity:
    parseInt(process.env.REFRESH_TOKEN_VALIDITY_SEC || "") || 86400,
  issuer: process.env.JWT_ISSUER || "",
  audience: process.env.JWT_AUDIENCE || "",
  secret: process.env.JWT_SECRET || "",
  algorithm: process.env.JWT_ALGORITHM || "",
};

// Getters so a value changed at runtime (tests) is picked up.
export const googleOAuth = {
  get clientId() {
    return ((process.env.GOOGLE_CLIENT_ID || "").trim());
  },
  get clientSecret() {
    return ((process.env.GOOGLE_CLIENT_SECRET || "").trim());
  },
  get callbackUrl() {
    return ((process.env.GOOGLE_CALLBACK_URL || "").trim());
  },
  // Frontend page the browser returns to after the Google round trip.
  get successRedirectUrl() {
    return ((process.env.GOOGLE_SUCCESS_REDIRECT_URL || "").trim());
  },
};

// Tests wipe tables, so they must never point at the main database.
export const postresConnectionString =
  (environment === "test" ? process.env.TEST_DB_URL : process.env.DB_URL) || "";
