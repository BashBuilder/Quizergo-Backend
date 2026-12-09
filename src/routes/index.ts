import { Router } from "express";
import authRoutes from "./auth.route.js";
import questionRoutes from "./question.route.js";
import quizRoutes from "./quiz.route.js";
import { userRoutes } from "./user.route.js";
import { webhookRoutes } from "./webhook.route.js";
import qbotRoutes from "./qbot.route.js";
import appConfigRoutes from "./app-config.route.js";

export const version = "api/v1";

export const registerRoutes = (app: Router) => {
  app.get("/", (_, res) => {
    res.send("Welcome to Quizergo API");
  });

  app.get("/health", (_, res) => res.send("Server is ok"));

  app.use(`/${version}/app-config`, appConfigRoutes);
  app.use(`/${version}/webhook`, webhookRoutes);
  app.use(`/${version}/auth`, authRoutes);
  app.use(`/${version}/questions`, questionRoutes);
  app.use(`/${version}/quiz`, quizRoutes);
  app.use(`/${version}/user`, userRoutes);
  app.use(`/${version}/qbot`, qbotRoutes);

  app.use((_, res) => {
    res.status(404).send("Not found");
  });
};
