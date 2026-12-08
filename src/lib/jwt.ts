import { tokenInfo } from "../config/config.js";
import { User } from "../generated/prisma/client.js";
import { InternalServerError, UnauthorizedError } from "./errors.js";
import jwt from "jsonwebtoken";

export class JwtPayload {
  aud: string;
  sub: string;
  iss: string;
  exp: number;
  iat: number;
  prm: string;

  constructor(
    issuer: string,
    audience: string,
    subject: string,
    permission: string,
    validity: number,
  ) {
    this.aud = audience;
    this.sub = subject;
    this.iss = issuer;
    this.iat = Math.floor(Date.now() / 1000);
    this.exp = this.iat + validity;
    this.prm = permission;
  }
}

export async function encodeToken(
  payload: JwtPayload,
  secret: string,
): Promise<string> {
  if (!secret) throw new InternalServerError("Token secret not defined");
  return new Promise((resolve, reject) => {
    jwt.sign(payload, secret, (err, token) => {
      if (err) {
        return reject(new InternalServerError("Token generation failed"));
      }
      resolve(token as string);
    });
  });
}

export async function validateToken(
  token: string,
  secret: string,
): Promise<JwtPayload> {
  if (!token) throw new UnauthorizedError("Token not defined");
  return new Promise((resolve, reject) => {
    jwt.verify(token, secret, (err, decoded) => {
      if (err?.name === "TokenExpiredError") {
        return reject(new UnauthorizedError("Token expired"));
      }
      if (err) {
        return reject(new UnauthorizedError("Token validation failed"));
      }
      resolve(decoded as JwtPayload);
    });
  });
}

export async function createTokens(
  user: User,
  accessTokenKey: string,
  refreshTokenKey: string,
) {
  const accessTokenBody = new JwtPayload(
    tokenInfo.issuer,
    tokenInfo.audience,
    user.id,
    accessTokenKey,
    tokenInfo.accessTokenValidity,
  );
  const refreshTokenBody = new JwtPayload(
    tokenInfo.issuer,
    tokenInfo.audience,
    user.id,
    refreshTokenKey,
    tokenInfo.refreshTokenValidity,
  );
  const [accessToken, refreshToken] = await Promise.all([
    encodeToken({ ...accessTokenBody }, tokenInfo.secret),
    encodeToken({ ...refreshTokenBody }, tokenInfo.secret),
  ]);
  if (!accessToken || !refreshToken) {
    throw new InternalServerError("Token generation failed");
  }
  return { accessToken, refreshToken };
}

export const validateTokenData = (payload: JwtPayload) => {
  if (payload.aud !== tokenInfo.audience)
    throw new UnauthorizedError("Audience not found");
  if (payload.iss !== tokenInfo.issuer)
    throw new UnauthorizedError("Issuer not found");
  if (!payload.sub) throw new UnauthorizedError("Subject not found");
  if (!payload.exp) throw new UnauthorizedError("Expiration not found");
  if (!payload.iat) throw new UnauthorizedError("Issued at not found");
  if (!payload.prm) throw new UnauthorizedError("Permission not found");
  return true;
};
