import { prisma } from "../config/prisma.js";

interface PaginationParams {
  page?: number;
  limit?: number;
}

interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

type StoredQuestionSnapshot = {
  question?: string;
  correctAnswer?: string;
  solution?: string | null;
};

export const getQuizResultById = async (userId: string, id: string) => {
  const result = await prisma.quizResult.findFirst({
    where: { id, userId },
    include: {
      answers: {
        orderBy: { createdAt: "asc" },
        include: {
          question: {
            select: {
              question: true,
              options: true,
              image: true,
              answer: true,
              solution: true,
            },
          },
        },
      },
    },
  });

  if (!result) return null;

  const groups = new Map<string, BreakdownQuestion[]>();
  const buckets = {
    correct: new Map<string, number>(),
    incorrect: new Map<string, number>(),
    skipped: new Map<string, number>(),
  };

  for (const answer of result.answers) {
    const snapshot = (answer.questionSnapshot ?? {}) as StoredQuestionSnapshot;
    const status = answer.status.toLowerCase() as
      | "correct"
      | "incorrect"
      | "skipped";

    const group = groups.get(answer.subject) ?? [];
    group.push({
      questionId: answer.questionId,
      question: answer.question.question ?? snapshot.question ?? "",
      option: answer.question.options as unknown as Option,
      image: answer.question.image ?? null,
      userAnswer: answer.userAnswer ?? null,
      correctAnswer:
        snapshot.correctAnswer ?? answer.question.answer,
      solution: snapshot.solution ?? answer.question.solution ?? null,
      status,
    });
    groups.set(answer.subject, group);

    const bucket = buckets[status];
    bucket.set(answer.subject, (bucket.get(answer.subject) ?? 0) + 1);
  }

  const counts = (bucket: Map<string, number>) =>
    [...bucket.entries()].map(([subject, count]) => ({ subject, count }));

  return {
    sessionId: result.sessionId,
    score: result.score,
    total: result.total,
    correct: counts(buckets.correct),
    incorrect: counts(buckets.incorrect),
    skipped: counts(buckets.skipped),
    timeTaken: result.timeTaken,
    breakdown: [...groups.entries()].map(([subject, questions]) => ({
      subject,
      questions,
    })),
    submittedAt: result.submittedAt.getTime(),
  };
};

export const getUserQuizHistory = async (
  userId: string,
  { page = 1, limit = 10 }: PaginationParams = {},
): Promise<PaginatedResult<any>> => {
  const safePage = Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1;
  const safeLimit = Number.isFinite(limit)
    ? Math.min(100, Math.max(1, Math.floor(limit)))
    : 10;
  const skip = (safePage - 1) * safeLimit;

  const [userHistory, total] = await Promise.all([
    prisma.quizResult.findMany({
      where: { userId },
      orderBy: { submittedAt: "desc" },
      skip,
      take: safeLimit,
    }),
    prisma.quizResult.count({ where: { userId } }),
  ]);

  return {
    data: userHistory,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
};
