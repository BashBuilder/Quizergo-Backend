import express, { Express } from "express";
import "dotenv/config.js";
import "./services/event.service.js";
import { errorHandler } from "./middleware/error.middleware.js";
import { prisma } from "./config/prisma.js";
import { connectRedis, disconnectRedis } from "./cache/index.js";
import Logger from "./core/Logger.js";
import { registerRoutes } from "./routes/index.js";
import registerMiddleware from "./middleware/index.js";
import { handleEnv } from "./utils/env.util.js";
import { Sentry, isSentryEnabled } from "./instrument.js";

const app: Express = express();

registerMiddleware(app);
registerRoutes(app);

if (isSentryEnabled) {
  Sentry.setupExpressErrorHandler(app);
}

app.use(errorHandler);
export const initializeApp = async () => {
  await handleEnv();
  await prisma
    .$connect()
    .then(() => Logger.info("Connected to PostgreSQL database"));
  await connectRedis();
};

export async function shutdown() {
  if (isSentryEnabled) {
    await Sentry.close(2000);
  }
  await prisma.$disconnect();
  await disconnectRedis();
}

export default app;
