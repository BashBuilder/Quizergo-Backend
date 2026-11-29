import { describe, it, expect, beforeAll, afterAll } from "vitest";
import redisClient from "../src/cache/index.js";
import { connectRedis, disconnectRedis, isRedisHealthy, pingRedis } from "../src/cache/index.js";

describe("Redis Cache", () => {
  beforeAll(async () => {
    await connectRedis();
  });

  afterAll(async () => {
    await disconnectRedis();
  });

  it("should connect to Redis", async () => {
    expect(isRedisHealthy()).toBe(true);
  });

  it("should respond to ping", async () => {
    const result = await pingRedis();
    expect(result).toBe(true);
  });

  it("should set and get values", async () => {
    await redisClient.set("test:cache", "hello world", { EX: 10 });
    const value = await redisClient.get("test:cache");
    expect(value).toBe("hello world");
  });

  it("should support TTL", async () => {
    await redisClient.set("test:ttl", "value", { EX: 60 });
    const ttl = await redisClient.ttl("test:ttl");
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(60);
  });

  it("should support incr", async () => {
    await redisClient.set("test:counter", "0");
    const first = await redisClient.incr("test:counter");
    const second = await redisClient.incr("test:counter");
    expect(first).toBe(1);
    expect(second).toBe(2);
  });

  it("should support expire", async () => {
    await redisClient.set("test:expire", "value", { EX: 300 });
    const result = await redisClient.expire("test:expire", 60);
    expect(result).toBe(1);
    const ttl = await redisClient.ttl("test:expire");
    expect(ttl).toBeLessThanOrEqual(60);
  });

  it("should delete keys", async () => {
    await redisClient.set("test:delete", "value");
    await redisClient.del("test:delete");
    const value = await redisClient.get("test:delete");
    expect(value).toBeNull();
  });

  it("should support keys pattern", async () => {
    await redisClient.set("test:pattern:1", "a");
    await redisClient.set("test:pattern:2", "b");
    const keys = await redisClient.keys("test:pattern:*");
    expect(keys.length).toBeGreaterThanOrEqual(2);
  });

  it("should handle non-existent keys", async () => {
    const value = await redisClient.get("test:nonexistent");
    expect(value).toBeNull();
  });
});