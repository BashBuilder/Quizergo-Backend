import { NextFunction, Request, Response, Router } from "express";
import { JwtPayload, validateToken, validateTokenData } from "../lib/jwt.js";
import { tokenInfo } from "../config/config.js";
import { prisma } from "../config/prisma.js";
import { BadTokenError, UnauthorizedError } from "../lib/errors.js";
import { KeyStatus } from "../generated/prisma/enums.js";
import asyncHandler from "../helper/asyncHandle.js";

async function authenticateAccessToken(token: string) {
  let payload: JwtPayload;
  try {
    payload = await validateToken(token, tokenInfo.secret);
  } catch {
    throw new BadTokenError();
  }

  validateTokenData(payload);

  const userWithKey = await prisma.user.findUnique({
    where: { id: payload.sub },
    include: { keyStore: true },
  });
  if (!userWithKey) throw new UnauthorizedError("User does not exist");

  const { keyStore, ...user } = userWithKey;
  if (
    !keyStore ||
    keyStore.primaryKey !== payload.prm ||
    keyStore.status !== KeyStatus.ACTIVE
  ) {
    throw new BadTokenError();
  }

  return { user, keyStore };
}

const requireAuth: Router = Router();

requireAuth.use(
  asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
    const accessToken = req.headers.authorization?.split(" ")[1];
    if (!accessToken) throw new UnauthorizedError("Access token not found");

    const { user, keyStore } = await authenticateAccessToken(accessToken);
    req.accessToken = accessToken;
    req.user = user;
    req.keyStore = keyStore;
    next();
  }),
);

// Attaches req.user when a valid access token is present, but never rejects.
// Used by routes that serve both guests and signed-in users, so signed-in
// requests keep their conversations and history.
export const optionalAuth = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    // Browsers may rely on the httpOnly cookie; API clients use the header.
    const accessToken =
      req.headers.authorization?.split(" ")[1] ?? req.cookies?.accessToken;
    if (!accessToken) return next();

    try {
      const { user, keyStore } = await authenticateAccessToken(accessToken);
      req.accessToken = accessToken;
      req.user = user;
      req.keyStore = keyStore;
    } catch {
      // Invalid or expired token: continue as a guest.
    }

    next();
  },
);

export default requireAuth;
