import { createClient, RedisClientType } from "redis";
import { redisConfig } from "../config/redis.js";
import Logger from "../core/Logger.js";

let redisClient: RedisClientType | null = null;
let redisUrl: string | null = null;

function createClientInstance(): RedisClientType {
  if (!redisUrl) {
    redisUrl = redisConfig.url;
    if (!redisUrl) {
      throw new Error("REDIS_URL or TEST_REDIS_URL must be set in environment");
    }
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const client: RedisClientType = createClient({ url: redisUrl }) as any;

  client.on("connect", () => Logger.info("Redis client connecting"));
  client.on("ready", () => Logger.info("Redis client ready"));
  client.on("reconnecting", () => Logger.warn("Redis client reconnecting"));
  client.on("error", (err) => Logger.error("Redis client error", err));
  client.on("warning", (warn) => Logger.warn("Redis client warning", warn));
  client.on("end", () => Logger.info("Redis client disconnected"));

  return client;
}

function getRedisClient(): RedisClientType {
  if (!redisClient) {
    redisClient = createClientInstance();
  }
  return redisClient;
}

export async function connectRedis(): Promise<void> {
  const client = getRedisClient();
  if (client.isOpen || client.isReady) {
    return;
  }
  try {
    await client.connect();
  } catch (error) {
    Logger.error("Error connecting to Redis", error);
    throw error;
  }
}

export async function disconnectRedis(): Promise<void> {
  if (redisClient?.isOpen) {
    await redisClient.quit();
  }
}

export function isRedisHealthy(): boolean {
  return redisClient?.isOpen === true && redisClient?.isReady === true;
}

export async function pingRedis(): Promise<boolean> {
  try {
    const client = getRedisClient();
    const result = await client.ping();
    return result === "PONG";
  } catch {
    return false;
  }
}

export function getClient(): RedisClientType {
  return getRedisClient();
}

export default getRedisClient();
