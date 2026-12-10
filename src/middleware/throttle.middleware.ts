import { createHash } from "node:crypto";
import { Request, Response, NextFunction } from "express";
import redisClient from "../cache/index.js";

// One atomic round trip: the counter and its TTL are always set together, so a
// crash between two commands can never leave a key without an expiry.
const THROTTLE_SCRIPT = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("EXPIRE", KEYS[1], ARGV[1])
end
return {current, redis.call("TTL", KEYS[1])}
`;

function clientIp(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? "unknown";
}

// A "device" is the explicit client id when the app sends one, otherwise a
// fingerprint. The fingerprint keeps unrelated devices on the same NAT apart
// when their user agent or locale differs.
function deviceId(req: Request): string {
  const supplied = req.get("x-device-id");
  if (supplied) return `d:${supplied.slice(0, 256)}`;
  const fingerprint = [
    req.get("user-agent") ?? "",
    req.get("accept-language") ?? "",
    req.get("sec-ch-ua-platform") ?? "",
    clientIp(req),
  ].join("|");
  return `d:${createHash("sha256").update(fingerprint).digest("hex").slice(0, 32)}`;
}

// The account the request is about, so one account's attempts never block a
// different account on the same device.
function accountId(req: Request): string | undefined {
  if (req.user?.id) return `u:${req.user.id}`;
  const body = req.body as Record<string, unknown> | undefined;
  const email = body?.["email"];
  if (typeof email === "string" && email.trim()) {
    return `e:${email.trim().toLowerCase()}`;
  }
  return undefined;
}

export const throttleNetwork = (
  action: string,
  limit: number = 10,
  window: number = 60,
  identify: (req: Request) => string | undefined = accountId,
) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const scope = identify(req);
      const key = scope
        ? `throttle:${action}:${deviceId(req)}:${scope}`
        : `throttle:${action}:${deviceId(req)}`;

      const [current, ttl] = (await redisClient.eval(THROTTLE_SCRIPT, {
        keys: [key],
        arguments: [String(window)],
      })) as [number, number];
      // Repair keys minted by older code without a TTL.
      if (ttl < 0) {
        await redisClient.expire(key, window);
      }
      if (current > limit) {
        const retryAfter = ttl > 0 ? ttl : window;
        res.setHeader("Retry-After", String(retryAfter));
        return res.status(429).json({
          message: "Too many requests. Please try again later.",
          retryAfter,
        });
      }
      req.retriesLeft = limit - current;
      next();
    } catch (error) {
      next(error);
    }
  };
};
