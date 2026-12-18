import "./instrument.js";
import Logger from "./core/Logger.js";
import app, { initializeApp, shutdown } from "./app.js";
import { port } from "./config/config.js";
import { Sentry, isSentryEnabled } from "./instrument.js";

const startServer = async () => {
  try {
    await initializeApp();
    app.listen(port, () => {
      Logger.info(`Server is running on port ${port}`);
    });
  } catch (error) {
    Logger.error("Error starting server", error);
    if (isSentryEnabled) {
      Sentry.captureException(error);
      await Sentry.flush(2000);
    }
    process.exit(1);
  }
};

startServer();

const handleShutdown = async () => {
  await shutdown();
  process.exit(0);
};

process.on("SIGINT", handleShutdown);
process.on("SIGTERM", handleShutdown);
