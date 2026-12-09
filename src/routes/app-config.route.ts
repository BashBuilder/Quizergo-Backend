import { Router } from "express";
import {
  type AppPlatform,
  getMinAppVersion,
  getStoreUrl,
} from "../config/app-version.js";

const appConfigRoutes: Router = Router();

const platformConfig = (platform: AppPlatform) => ({
  minVersion: getMinAppVersion(platform),
  storeUrl: getStoreUrl(platform),
});

// Public on purpose: a client too old to call anything else must still be
// able to learn it has to update.
appConfigRoutes.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      android: platformConfig("android"),
      ios: platformConfig("ios"),
      forceUpdate: true,
    },
  });
});

export default appConfigRoutes;
