import { describe, it, expect, afterEach } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { prisma } from "../src/config/prisma.js";
import redisClient from "../src/cache/index.js";
import { version } from "../src/routes/index.js";

async function getOtpValue(key: string): Promise<string> {
  const raw = await redisClient.get(key);
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw);
    return parsed.otp || raw;
  } catch {
    return raw;
  }
}

describe("Password reset OTP flow", () => {
  const password = "123456";

  async function createUser() {
    const email = `reset-${Date.now()}-${Math.random().toString(36).slice(2)}@doe.com`;
    await request(app).post(`/${version}/auth/register`).send({
      firstName: "Reset",
      lastName: "Test",
      email,
      password,
      confirmPassword: password,
    });
    return email;
  }

  afterEach(async () => {
    await prisma.user.deleteMany({});
  });

  it("returns already-sent on a second forgot-password while OTP is valid", async () => {
    const email = await createUser();

    const first = await request(app)
      .post(`/${version}/auth/forgot-password`)
      .send({ email });
    expect(first.status).toBe(200);
    expect(first.body.status).toBe("otp_sent");

    const second = await request(app)
      .post(`/${version}/auth/forgot-password`)
      .send({ email });
    expect(second.status).toBe(200);
    expect(second.body.status).toBe("otp_already_sent");
  });

  it("keeps signup OTP and reset OTP separate", async () => {
    const email = await createUser();
    await request(app).post(`/${version}/auth/forgot-password`).send({ email });

    const signupOtp = await getOtpValue(`otp:auth:${email}`);
    expect(signupOtp).toBeTruthy();

    const res = await request(app)
      .post(`/${version}/auth/reset-password`)
      .send({
        email,
        otp: signupOtp,
        newPassword: "newpass1",
        confirmPassword: "newpass1",
      });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Invalid OTP");
  });

  it("resets the password with the reset OTP", async () => {
    const email = await createUser();
    await request(app).post(`/${version}/auth/forgot-password`).send({ email });

    const otp = await getOtpValue(`otp:password-reset:${email}`);
    expect(otp).toBeTruthy();

    const res = await request(app)
      .post(`/${version}/auth/reset-password`)
      .send({
        email,
        otp,
        newPassword: "newpass1",
        confirmPassword: "newpass1",
      });
    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Password reset successfully");
  });

  it("resends reset OTP on the shared endpoint after cooldown", async () => {
    const email = await createUser();
    await request(app).post(`/${version}/auth/forgot-password`).send({ email });

    const key = `otp:password-reset:${email}`;
    const stored = (await redisClient.get(key)) ?? "{}";
    const parsed = JSON.parse(stored);
    await redisClient.set(
      key,
      JSON.stringify({ ...parsed, createdAt: Date.now() - 61 * 1000 }),
      { EX: 600 },
    );

    const res = await request(app)
      .post(`/${version}/auth/resend-otp`)
      .send({ email, purpose: "reset" });
    expect(res.status).toBe(200);
    expect(res.body.message).toBe("OTP sent to your email");
  });
});
