import { configDotenv } from "dotenv";

configDotenv();

export const redisConfig = {
  host: process.env.REDIS_HOST || "",
  password: process.env.REDIS_PASSWORD || "",
  port: process.env.REDIS_PORT || 0,
  // Tests flush keys, so they must never point at the main Redis instance.
  url:
    (process.env.NODE_ENV === "test"
      ? process.env.TEST_REDIS_URL
      : process.env.REDIS_URL) || "",
};
