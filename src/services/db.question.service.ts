import { prisma } from "../config/prisma.js";
import { subjectImages } from "../lib/constants.js";
import {
  BadRequestError,
  handleFunctionError,
  ValidationError,
} from "../lib/errors.js";

function formatSubjectName(slug: string) {
  return slug.replace(/\b\w/g, (char) => char.toUpperCase());
}

// Maps a Question row onto the shape the quiz API already returns to clients.
export function toDbQuestion(q: {
  id: string;
  question: string;
  options: unknown;
  section: string;
  image: string | null;
  answer: string;
  solution: string | null;
  examType: string | null;
  examYear: string | null;
  questionType: string;
  questionNub: number | null;
  hasPassage: boolean;
  category: string | null;
  topic: string | null;
}): DbQuestionType {
  return {
    id: q.id,
    question: q.question,
    option: q.options as Option,
    section: q.section,
    image: q.image,
    answer: q.answer,
    solution: q.solution,
    examtype: q.examType,
    examyear: q.examYear,
    questionType:
      q.questionType === "theory" || q.questionType === "practical"
        ? q.questionType
        : "objective",
    questionNub: q.questionNub,
    hasPassage: q.hasPassage ? 1 : 0,
    category: q.category ?? q.topic,
  };
}

export class DbQuestionService {
  async getSubjects() {
    try {
      const rows = await prisma.question.groupBy({
        by: ["subject"],
        _count: { _all: true },
      });

      return rows
        .map(({ subject, _count }) => ({
          name: formatSubjectName(subject),
          apiKey: subject,
          questions: _count._all.toLocaleString("en-US"),
          image: subjectImages[subject] ?? "",
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
    } catch (error) {
      handleFunctionError(error, "fetching subjects from database");
    }
  }

  async getQuestionsBySubject(
    subject: string,
    limit: number = 10,
    topic?: string,
    year?: string,
  ) {
    try {
      const name = subject.toLowerCase();

      const where: Record<string, unknown> = { subject: name };
      if (topic) where.topic = topic;
      if (year) where.examYear = year;

      const total = await prisma.question.count({ where });
      if (total === 0) {
        const scope = topic
          ? `topic "${topic}"`
          : year
            ? `year "${year}"`
            : "questions";
        throw new ValidationError(
          `Subject "${subject}" has no ${scope} available`,
        );
      }

      // Random window so repeat sessions do not always get the same questions.
      const skip =
        total > limit ? Math.floor(Math.random() * (total - limit + 1)) : 0;
      const questions = await prisma.question.findMany({
        where,
        skip,
        take: limit,
        select: {
          id: true,
          question: true,
          options: true,
          section: true,
          image: true,
          answer: true,
          solution: true,
          examType: true,
          examYear: true,
          questionType: true,
          questionNub: true,
          hasPassage: true,
          category: true,
          topic: true,
        },
      });

      return { subject: name, status: 200, data: questions.map(toDbQuestion) };
    } catch (error) {
      handleFunctionError(error, "fetching questions from database");
    }
  }

  async getTopicsBySubject(subject: string) {
    try {
      const name = subject.toLowerCase();

      const rows = await prisma.question.groupBy({
        by: ["topic"],
        where: { subject: name },
        _count: { _all: true },
      });
      if (rows.length === 0) {
        throw new ValidationError(
          `Subject "${subject}" has no questions available`,
        );
      }

      return rows
        .filter((row) => row.topic !== null && row.topic !== "")
        .map(({ topic, _count }) => ({
          topic: topic!,
          count: _count._all,
        }))
        .sort((a, b) => b.count - a.count);
    } catch (error) {
      handleFunctionError(error, "fetching topics from database");
    }
  }

  async getYearsBySubject(subject: string) {
    try {
      const name = subject.toLowerCase();

      const rows = await prisma.question.groupBy({
        by: ["examYear"],
        where: { subject: name },
        _count: { _all: true },
      });
      if (rows.length === 0) {
        throw new ValidationError(
          `Subject "${subject}" has no questions available`,
        );
      }

      return rows
        .filter((row) => row.examYear !== null && row.examYear !== "")
        .map(({ examYear, _count }) => ({
          year: examYear!,
          count: _count._all,
        }))
        .sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0));
    } catch (error) {
      handleFunctionError(error, "fetching years from database");
    }
  }

  async gradeAnswers(subject: string, answers: Record<string, string>) {
    try {
      const questionIds = Object.keys(answers);
      if (questionIds.length === 0) {
        throw new BadRequestError("At least one answer is required");
      }

      const questions = await prisma.question.findMany({
        where: {
          id: { in: questionIds },
          subject: subject.toLowerCase(),
        },
        select: { id: true, answer: true },
      });

      if (questions.length === 0) {
        throw new BadRequestError("No matching questions found for grading");
      }

      const correctAnswers = new Map(questions.map((q) => [q.id, q.answer]));

      let score = 0;
      const breakdown = questionIds.map((qid) => {
        const userAnswer = answers[qid]?.toLowerCase().trim();
        const correctAnswer = correctAnswers.get(qid)?.toLowerCase().trim();
        const isCorrect = userAnswer === correctAnswer;
        if (isCorrect) score++;
        return {
          questionId: qid,
          userAnswer,
          correctAnswer,
          isCorrect,
        };
      });

      return {
        score,
        total: questionIds.length,
        breakdown,
      };
    } catch (error) {
      handleFunctionError(error, "grading answers");
    }
  }
}
