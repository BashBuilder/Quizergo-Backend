import { NextFunction, Request, Response } from "express";
import { DbQuestionService } from "../services/db.question.service.js";
import eventEmitter from "../config/events.js";
import { BadRequestError } from "../lib/errors.js";
import { GradeScoreInput } from "../models/subject.model.js";

const dbService = new DbQuestionService();

function parseSubjectQuery(subjectQuery: unknown): string | undefined {
  if (typeof subjectQuery === "string") return subjectQuery;
  if (Array.isArray(subjectQuery) && typeof subjectQuery[0] === "string") {
    return subjectQuery[0];
  }
  return undefined;
}

export const getSubjectLists = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const subjects = await dbService.getSubjects();
    res.status(200).json(subjects);
  } catch (error) {
    next(error);
  }
};

export const getQuestionsBySubject = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { subject: subjectQuery, limit, topic, year } = req.query;
    const subjectValue = parseSubjectQuery(subjectQuery);

    if (!subjectValue) {
      return res.status(400).json({ message: "Subject is required" });
    }

    const topicValue = typeof topic === "string" ? topic : undefined;
    const yearValue = typeof year === "string" ? year : undefined;

    const user = req.user;
    const questions = await dbService.getQuestionsBySubject(
      subjectValue,
      limit ? Number(limit) : undefined,
      topicValue,
      yearValue,
    );

    eventEmitter.emit("quiz.started", { user, subject: subjectValue });

    res.status(200).json({ questions });
    eventEmitter.emit("question.fetched", questions);
  } catch (error) {
    next(error);
  }
};

export const getTopicsBySubject = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const subjectValue = parseSubjectQuery(req.query.subject);

    if (!subjectValue) {
      return res.status(400).json({ message: "Subject is required" });
    }

    const topics = await dbService.getTopicsBySubject(subjectValue);
    res.status(200).json({ subject: subjectValue.toLowerCase(), topics });
  } catch (error) {
    next(error);
  }
};

export const getYearsBySubject = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const subjectValue = parseSubjectQuery(req.query.subject);

    if (!subjectValue) {
      return res.status(400).json({ message: "Subject is required" });
    }

    const years = await dbService.getYearsBySubject(subjectValue);
    res.status(200).json({ subject: subjectValue.toLowerCase(), years });
  } catch (error) {
    next(error);
  }
};

export const gradeScore = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { subject, answers } = req.body as GradeScoreInput;

    if (!subject || !answers || typeof answers !== "object") {
      throw new BadRequestError("Subject and answers are required");
    }

    const result = await dbService.gradeAnswers(subject, answers);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};
