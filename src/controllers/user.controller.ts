import { Request, Response, NextFunction } from "express";
import { NotFoundError } from "../lib/errors.js";
import {
  getQuizResultById,
  getUserQuizHistory,
} from "../services/user.service.js";

export const getCurrentUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ message: "Unauthorized" });

    const { password: _password, ...publicUser } = user;
    return res.status(200).json({ user: publicUser });
  } catch (error: any) {
    next(error);
  }
};

export const getQuizResult = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ message: "Unauthorized" });

    const result = await getQuizResultById(user.id, req.params.id as string);
    if (!result) throw new NotFoundError("Quiz result not found");

    return res.status(200).json(result);
  } catch (error: any) {
    next(error);
  }
};

export const getUserHistory = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ message: "Unauthorized" });

    const parsedPage = Number.parseInt(String(req.query.page ?? ""), 10);
    const parsedLimit = Number.parseInt(String(req.query.limit ?? ""), 10);
    const page = Number.isFinite(parsedPage) ? Math.max(parsedPage, 1) : 1;
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(parsedLimit, 1), 100)
      : 10;

    const userHistory = await getUserQuizHistory(user.id, { page, limit });
    return res.status(200).json(userHistory);
  } catch (error: any) {
    next(error);
  }
};
