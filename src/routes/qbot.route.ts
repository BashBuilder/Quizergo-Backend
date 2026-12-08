import { Router } from "express";
import {
  sendMessage,
  sendMessageNonStreaming,
  createConversation,
  getConversations,
  getConversation,
  getMessageHistory,
  updateConversation,
  deleteConversation,
} from "../controllers/qbot.controller.js";
import requireAuth, { optionalAuth } from "../middleware/auth.middleware.js";
import validateRequest, { ValidationSource } from "../helper/validator.js";
import { throttleNetwork } from "../middleware/throttle.middleware.js";
import { qbotConfig } from "../config/qbot.js";
import {
  sendMessageModel,
  createConversationModel,
  conversationIdParams,
  messageHistoryModel,
  listConversationsModel,
  updateConversationModel,
} from "../models/qbot.model.js";

const qbotRoutes: Router = Router();

// Message endpoints are available to both authenticated and guest users
// Use network-level throttling (by IP) for guest users
const guestMessageRateLimiter = throttleNetwork(
  "qbot:message",
  qbotConfig.rateLimit.maxRequests,
  qbotConfig.rateLimit.windowSec,
);

// Send message (streaming) - open to guests
qbotRoutes.post(
  "/message",
  guestMessageRateLimiter,
  optionalAuth,
  validateRequest(sendMessageModel, ValidationSource.BODY),
  sendMessage,
);

// Send message (non-streaming) - open to guests
qbotRoutes.post(
  "/message/non-streaming",
  guestMessageRateLimiter,
  optionalAuth,
  validateRequest(sendMessageModel, ValidationSource.BODY),
  sendMessageNonStreaming,
);

// All other routes require authentication
qbotRoutes.use(requireAuth);

// Conversation management (requires auth)
qbotRoutes.post(
  "/conversations",
  validateRequest(createConversationModel, ValidationSource.BODY),
  createConversation,
);

qbotRoutes.get(
  "/conversations",
  validateRequest(listConversationsModel, ValidationSource.QUERY),
  getConversations,
);

qbotRoutes.get(
  "/conversations/:conversationId",
  validateRequest(conversationIdParams, ValidationSource.PARAMS),
  getConversation,
);

qbotRoutes.get(
  "/conversations/:conversationId/messages",
  validateRequest(conversationIdParams, ValidationSource.PARAMS),
  validateRequest(messageHistoryModel, ValidationSource.QUERY),
  getMessageHistory,
);

qbotRoutes.patch(
  "/conversations/:conversationId",
  validateRequest(conversationIdParams, ValidationSource.PARAMS),
  validateRequest(updateConversationModel, ValidationSource.BODY),
  updateConversation,
);

qbotRoutes.delete(
  "/conversations/:conversationId",
  validateRequest(conversationIdParams, ValidationSource.PARAMS),
  deleteConversation,
);

export default qbotRoutes;
