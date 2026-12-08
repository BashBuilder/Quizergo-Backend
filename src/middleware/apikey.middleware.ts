import { NextFunction, Router, Request, Response } from "express";
import validateRequest, { ValidationSource } from "../helper/validator.js";
import { apiKeySchema } from "../models/apikey.model.js";
import { Header } from "../utils/auth.util.js";
import { ForbiddenError } from "../lib/errors.js";
import { prisma } from "../config/prisma.js";

const apikeyRouter: Router = Router();

apikeyRouter.use(
  validateRequest(apiKeySchema, ValidationSource.HEADERS),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const key = req.headers[Header.API_KEY]?.toString();
      if (!key) throw new ForbiddenError();
      const apiKey = await prisma.apiKey.findUnique({ where: { key } });
      if (!apiKey) throw new ForbiddenError();
      req.apiKey = apiKey;
      next();
    } catch (error) {
      next(error);
    }
  },
);

export default apikeyRouter;
