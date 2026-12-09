import { afterEach, describe, expect, it } from "vitest";
import {
  compareVersions,
  getMinAppVersion,
  getStoreUrl,
  isOutdated,
} from "../src/config/app-version.js";

const watchedKeys = [
  "MIN_APP_VERSION_ANDROID",
  "MIN_APP_VERSION_IOS",
  "ANDROID_STORE_URL",
  "IOS_STORE_URL",
] as const;

afterEach(() => {
  for (const key of watchedKeys) delete process.env[key];
});

describe("compareVersions", () => {
  it("orders dotted versions numerically, not lexically", () => {
    expect(compareVersions("1.10.0", "1.9.9")).toBe(1);
    expect(compareVersions("1.0.0", "1.0.1")).toBe(-1);
    expect(compareVersions("2.0", "2.0.0")).toBe(0);
  });

  it("ignores a leading v and pre-release suffix", () => {
    expect(compareVersions("v1.2.0", "1.2.0")).toBe(0);
    expect(compareVersions("1.2.0-beta", "1.2.0")).toBe(0);
  });
});

describe("minimum version config", () => {
  it("defaults to 1.0.0 per platform", () => {
    expect(getMinAppVersion("android")).toBe("1.0.0");
    expect(getMinAppVersion("ios")).toBe("1.0.0");
  });

  it("reads the platform override from the environment", () => {
    process.env.MIN_APP_VERSION_ANDROID = "1.4.0";

    expect(getMinAppVersion("android")).toBe("1.4.0");
    expect(isOutdated("1.3.9", "android")).toBe(true);
    expect(isOutdated("1.4.0", "android")).toBe(false);
  });

  it("falls back to a store listing when no URL is set", () => {
    expect(getStoreUrl("android")).toContain("com.quizergo.app");

    process.env.IOS_STORE_URL = "https://apps.apple.com/app/id123";
    expect(getStoreUrl("ios")).toBe("https://apps.apple.com/app/id123");
  });
});
