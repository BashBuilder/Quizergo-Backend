import { NextFunction, Request, Response, Router } from "express";
import { validateAuth, ValidationSource } from "../helper/validator.js";
import { authenticateApiSchema } from "../models/apikey.model.js";
import {
  createTokens,
  JwtPayload,
  validateToken,
  validateTokenData,
} from "../lib/jwt.js";
import { environment, tokenInfo } from "../config/config.js";
import { prisma } from "../config/prisma.js";
import { BadTokenError, UnauthorizedError } from "../lib/errors.js";
import { KeyStatus } from "../generated/prisma/enums.js";
import asyncHandler from "../helper/asyncHandle.js";

const requireAuth: Router = Router();

requireAuth.use(
  // validateAuth(authenticateApiSchema, ValidationSource.COOKIES),
  // validateAuth(authenticateApiSchema, ValidationSource.HEADERS),
  asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
    try {
      // const accessToken = req?.cookies?.accessToken;
      const accessToken = req?.headers?.authorization?.split(" ")[1];
      if (!accessToken) throw new UnauthorizedError("Access token not found");

      req.accessToken = accessToken;
      let payload: JwtPayload;
      try {
        payload = await validateToken(accessToken, tokenInfo.secret);
      } catch (err) {
        throw new BadTokenError();
      }

      // Access token was valid — continue normally
      validateTokenData(payload);
      const user = await prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user) throw new UnauthorizedError("User does not exist");
      req.user = user;

      const keyStore = await prisma.keyStore.findUnique({
        where: {
          client: payload.sub,
          primaryKey: payload.prm,
          status: KeyStatus.ACTIVE,
        },
      });
      if (!keyStore) throw new BadTokenError();
      req.keyStore = keyStore;
      next();
    } catch (error) {
      next(error);
    }
  }),
);

// Attaches req.user when a valid access token is present, but never rejects.
// Used by routes that serve both guests and signed-in users, so signed-in
// requests keep their conversations and history.
export const optionalAuth = asyncHandler(
  async (req: Request, res: Response, next: NextFunction) => {
    // Browsers may rely on the httpOnly cookie; API clients use the header.
    const accessToken =
      req.headers.authorization?.split(" ")[1] ?? req.cookies?.accessToken;
    if (!accessToken) return next();

    try {
      const payload = await validateToken(accessToken, tokenInfo.secret);
      validateTokenData(payload);

      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
      });
      const keyStore = user
        ? await prisma.keyStore.findUnique({
            where: {
              client: payload.sub,
              primaryKey: payload.prm,
              status: KeyStatus.ACTIVE,
            },
          })
        : null;

      if (user && keyStore) {
        req.accessToken = accessToken;
        req.user = user;
        req.keyStore = keyStore;
      }
    } catch {
      // Invalid or expired token: continue as a guest.
    }

    next();
  },
);

export default requireAuth;
