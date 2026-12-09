import { NextFunction, Request, Response } from "express";
import {
  getMinAppVersion,
  getStoreUrl,
  isAppPlatform,
  isOutdated,
} from "../config/app-version.js";
import { ErrorCode } from "../lib/errors.js";

// The config endpoint must answer outdated clients, and health checks never
// carry a version header.
const EXEMPT_PATHS = ["/health", "/api/v1/app-config"];

/**
 * Rejects requests from clients below the minimum supported version with
 * HTTP 426 so a session that was already open (backgrounded app) is stopped
 * at the next API call instead of silently misbehaving.
 *
 * Clients that send no X-App-Version header (web, scripts, old builds) pass
 * through: only identified native clients are enforced.
 */
export const enforceMinimumAppVersion = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const version = req.header("x-app-version")?.trim();
  if (!version || EXEMPT_PATHS.some((path) => req.path.startsWith(path))) {
    return next();
  }

  const platform = req.header("x-app-platform")?.trim().toLowerCase() ?? "";
  if (!isAppPlatform(platform) || !isOutdated(version, platform)) {
    return next();
  }

  const minVersion = getMinAppVersion(platform);

  return res.status(426).json({
    success: false,
    code: ErrorCode.UPGRADE_REQUIRED,
    message: "This version of the app is no longer supported. Update to continue.",
    data: {
      platform,
      currentVersion: version,
      minVersion,
      storeUrl: getStoreUrl(platform),
    },
  });
};
