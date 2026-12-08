import { Request, Response, NextFunction } from "express";
import redisClient from "../cache/index.js";

export const throttleNetwork = (
  action: string,
  limit: number = 10,
  window: number = 60,
) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ip = req.ip || req.headers["x-forwarded-for"];
      const key = `throttle:${ip}:${action}`;
      const current = await redisClient.incr(key);
      if (current === 1) {
        await redisClient.expire(key, window);
      }
      if (current > limit) {
        const ttl = await redisClient.ttl(key);
        return res.status(429).json({
          message: "Too many requests. Please try again later.",
          retryAfter: ttl,
        });
      }
      req.retriesLeft = limit - current;
      next();
    } catch (error) {
      next(error);
    }
  };
};
