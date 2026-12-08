import { Request, Response, NextFunction } from "express";
import { AppError, ErrorCode } from "../lib/errors.js";
import Logger from "../core/Logger.js";
import { environment } from "../config/config.js";

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  const errObj = err as { message?: string; isAxiosError?: boolean } | null;
  Logger.error(errObj?.message || "operation error occured", err);
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code,
    });
  }
  if (errObj?.isAxiosError) {
    return res.status(502).json({
      success: false,
      message: "External service error",
      code: ErrorCode.INTERNAL_SERVER_ERROR,
    });
  }

  if (err instanceof Error) {
    return res.status(500).json({
      success: false,
      message:
        environment === "production" ? "Internal Server Error" : err.message,
      code: ErrorCode.INTERNAL_SERVER_ERROR,
    });
  }
  return res.status(500).json({
    success: false,
    message: "Something went wrong",
    code: ErrorCode.INTERNAL_SERVER_ERROR,
  });
};
