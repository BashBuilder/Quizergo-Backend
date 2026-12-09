export type AppPlatform = "android" | "ios";

const DEFAULT_MIN_VERSION = "1.0.0";

const defaultStoreUrls: Record<AppPlatform, string> = {
  android: "https://play.google.com/store/apps/details?id=com.quizergo.app",
  ios: "https://apps.apple.com/app/quizergo",
};

export const isAppPlatform = (value: string): value is AppPlatform =>
  value === "android" || value === "ios";

// Getters so a value changed at runtime (tests, deploys) is picked up without
// a restart of the module graph.
export const getMinAppVersion = (platform: AppPlatform) =>
  (platform === "android"
    ? process.env.MIN_APP_VERSION_ANDROID
    : process.env.MIN_APP_VERSION_IOS
  )?.trim() || DEFAULT_MIN_VERSION;

export const getStoreUrl = (platform: AppPlatform) =>
  (platform === "android"
    ? process.env.ANDROID_STORE_URL
    : process.env.IOS_STORE_URL
  )?.trim() || defaultStoreUrls[platform];

// Compares dotted semantic versions numerically. Pre-release suffixes are
// ignored: "1.2.0-beta" counts as "1.2.0".
export const compareVersions = (a: string, b: string) => {
  const parse = (value: string) => {
    const core = value.trim().replace(/^v/i, "").split("-")[0] ?? "";

    return core.split(".").map((part) => parseInt(part, 10) || 0);
  };

  const left = parse(a);
  const right = parse(b);

  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }

  return 0;
};

export const isOutdated = (version: string, platform: AppPlatform) =>
  compareVersions(version, getMinAppVersion(platform)) < 0;
