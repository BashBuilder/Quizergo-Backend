import "dotenv/config.js";
import Logger from "./core/Logger.js";
import app, { initializeApp, shutdown } from "./app.js";
import { port } from "./config/config.js";

const startServer = async () => {
  try {
    await initializeApp();
    app.listen(port, () => {
      Logger.info(`Server is running on port ${port}`);
    });
  } catch (error) {
    Logger.error("Error starting server", error);
    process.exit(1);
  }
};

startServer();

process.on("SIGINT", async () => {
  await shutdown();
  process.exit(0);
});
