import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { throttleNetwork } from "../src/middleware/throttle.middleware.js";

const buildApp = () => {
  const app = express();
  app.use(express.json());
  app.post(
    "/login",
    throttleNetwork("login", 2, 60),
    (_req, res) => void res.status(200).json({ ok: true }),
  );
  app.post(
    "/guest",
    throttleNetwork("guest", 1, 60),
    (_req, res) => void res.status(200).json({ ok: true }),
  );
  return app;
};

const login = (app: express.Express, device: string, email: string) =>
  request(app)
    .post("/login")
    .set("x-device-id", device)
    .send({ email, password: "secret" });

describe("throttleNetwork", () => {
  it("blocks after the limit for one device and account", async () => {
    const app = buildApp();
    expect((await login(app, "device-1", "a@test.com")).status).toBe(200);
    expect((await login(app, "device-1", "a@test.com")).status).toBe(200);
    const blocked = await login(app, "device-1", "a@test.com");
    expect(blocked.status).toBe(429);
    expect(blocked.headers["retry-after"]).toBeDefined();
  });

  it("tracks each device independently for the same account", async () => {
    const app = buildApp();
    await login(app, "device-1", "a@test.com");
    await login(app, "device-1", "a@test.com");
    expect((await login(app, "device-1", "a@test.com")).status).toBe(429);
    expect((await login(app, "device-2", "a@test.com")).status).toBe(200);
  });

  it("tracks each account independently on the same device", async () => {
    const app = buildApp();
    await login(app, "device-1", "a@test.com");
    await login(app, "device-1", "a@test.com");
    expect((await login(app, "device-1", "a@test.com")).status).toBe(429);
    expect((await login(app, "device-1", "b@test.com")).status).toBe(200);
  });

  it("tracks devices independently when no account is supplied", async () => {
    const app = buildApp();
    const guest = (device: string) =>
      request(app).post("/guest").set("x-device-id", device).send({});
    expect((await guest("device-1")).status).toBe(200);
    expect((await guest("device-1")).status).toBe(429);
    expect((await guest("device-2")).status).toBe(200);
  });
});
