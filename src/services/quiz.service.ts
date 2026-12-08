import redisClient from "../cache/index.js";
import { NotFoundError, ValidationError } from "../lib/errors.js";
import { DbQuestionService } from "./db.question.service.js";
import { v4 as uuidv4 } from "uuid";

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = result[i]!;
    result[i] = result[j]!;
    result[j] = tmp;
  }
  return result;
}

function mergeAnswers(
  existing: AnswersType[],
  incoming: AnswersType[],
): AnswersType[] {
  const merged = existing.map((entry) => ({
    subject: entry.subject,
    answers: { ...entry.answers },
  }));
  for (const item of incoming) {
    const found = merged.find((a) => a.subject === item.subject);
    if (found) {
      found.answers = { ...found.answers, ...item.answers };
    } else {
      merged.push({ subject: item.subject, answers: { ...item.answers } });
    }
  }
  return merged;
}

export class QuizSessionService {
  private dbService = new DbQuestionService();

  private sanitizeQuestions(questions: DbQuestionType[]) {
    return questions.map(({ answer, solution, ...q }) => q);
  }

  async createSession(
    userId: string | undefined,
    config: {
      subjects: string[];
      questionCount: number;
      duration?: number;
      topic?: string | undefined;
      year?: string | undefined;
    },
  ) {
    const sessionId = uuidv4();
    // Timed sittings get a grace window past the deadline. Untimed sittings keep
    // the paper in Redis for a full study session; syncs never extend it.
    const SESSION_TTL = config.duration ? (config.duration + 5) * 60 : 6 * 60 * 60;
    const allQuestions: QuizQuestionsType[] = [];
    const sanitizedQuestions: Array<{
      subject: string;
      questions: Omit<DbQuestionType, "answer" | "solution">[];
    }> = [];

    const fetched = await Promise.all(
      config.subjects.map(async (subject) => {
        const res = await this.dbService.getQuestionsBySubject(
          subject,
          config.questionCount,
          config.topic,
          config.year,
        );
        return { subject, questions: shuffle(res.data) };
      }),
    );

    for (const { subject, questions } of fetched) {
      allQuestions.push({ subject, questions });
      sanitizedQuestions.push({
        subject,
        questions: this.sanitizeQuestions(questions),
      });
    }

    const sessionData = {
      sessionId,
      userId,
      config,
      questions: allQuestions,
      answers: [] as AnswersType[],
      startedAt: Date.now(),
      expiresAt: config.duration
        ? Date.now() + config.duration * 60 * 1000
        : null,
      submitted: false,
    };

    await redisClient.setEx(
      `session:${sessionId}`,
      SESSION_TTL,
      JSON.stringify(sessionData),
    );

    return {
      sessionId,
      totalQuestions: allQuestions.reduce(
        (acc, g) => acc + g.questions.length,
        0,
      ),
      duration: config.duration ?? null,
      expiresAt: sessionData.expiresAt,
      questions: sanitizedQuestions,
    };
  }

  async getSession(sessionId: string) {
    const key = `session:${sessionId}`;
    const [data, ttl] = await Promise.all([
      redisClient.get(key),
      redisClient.ttl(key),
    ]);
    return data && ttl > 0 ? { ...JSON.parse(data), ttl } : null;
  }

  async removeSession(sessionId: string) {
    await redisClient.del(`session:${sessionId}`);
  }

  async syncAnswers(
    sessionId: string,
    userId: string | undefined,
    answers: AnswersType[],
  ) {
    const session = await this.getSession(sessionId);
    if (!session) throw new NotFoundError("Session not found or expired");
    if (session.userId && session.userId !== userId)
      throw new ValidationError("Unauthorized");
    if (session.submitted)
      throw new ValidationError("Session already submitted");

    const { ttl, ...sessionData } = session;
    const merged = mergeAnswers(sessionData.answers ?? [], answers);

    sessionData.answers = merged;
    sessionData.lastSyncedAt = Date.now();

    await redisClient.setEx(
      `session:${sessionId}`,
      ttl,
      JSON.stringify(sessionData),
    );

    const total = merged.reduce(
      (acc, g) => acc + Object.keys(g.answers).length,
      0,
    );
    return { synced: answers.length, total };
  }

  async gradeSession(
    sessionId: string,
    userId: string | undefined,
    finalAnswers: AnswersType[] | null,
  ): Promise<QuizResultReturnType> {
    const session = await this.getSession(sessionId);
    if (!session) throw new NotFoundError("Session not found or expired");
    if (session.userId && session.userId !== userId)
      throw new ValidationError("Unauthorized submission");
    if (session.submitted) throw new ValidationError("Already submitted");

    // Merge final answers over synced answers
    const mergedAnswers: AnswersType[] = finalAnswers?.length
      ? mergeAnswers(session.answers ?? [], finalAnswers)
      : (session.answers ?? []);

    const sessionQuestions: QuizQuestionsType[] = session.questions;

    const correct: { subject: string; count: number }[] = [];
    const incorrect: { subject: string; count: number }[] = [];
    const skipped: { subject: string; count: number }[] = [];
    const breakdown: BreakdownGroup[] = [];

    for (const group of sessionQuestions) {
      const { subject, questions } = group;
      const answersForSubject =
        mergedAnswers.find((a) => a.subject === subject)?.answers ?? {};

      const groupBreakdown: BreakdownQuestion[] = questions.map((q) => {
        const userAnswer =
          answersForSubject[q.id]?.toLowerCase().trim() || null;
        const correctAnswer = q.answer.toLowerCase().trim();

        let status: "correct" | "incorrect" | "skipped";

        if (!userAnswer) {
          status = "skipped";
          const entry = skipped.find((s) => s.subject === subject);
          entry ? entry.count++ : skipped.push({ subject, count: 1 });
        } else if (userAnswer === correctAnswer) {
          status = "correct";
          const entry = correct.find((c) => c.subject === subject);
          entry ? entry.count++ : correct.push({ subject, count: 1 });
        } else {
          status = "incorrect";
          const entry = incorrect.find((i) => i.subject === subject);
          entry ? entry.count++ : incorrect.push({ subject, count: 1 });
        }

        return {
          questionId: q.id, // mockId
          question: q.question,
          option: q.option,
          image: q.image ?? null,
          userAnswer,
          correctAnswer: q.answer,
          solution: q.solution ?? null,
          status,
        };
      });

      breakdown.push({ subject, questions: groupBreakdown });
    }

    const total = sessionQuestions.reduce(
      (acc, g) => acc + g.questions.length,
      0,
    );
    const scoreCount = correct.reduce((acc, c) => acc + c.count, 0);
    const timeTaken = Math.round((Date.now() - session.startedAt) / 1000);

    const result: QuizResultReturnType = {
      sessionId,
      score: scoreCount,
      total,
      correct,
      incorrect,
      skipped,
      timeTaken,
      breakdown,
      submittedAt: Date.now(),
    };

    await this.removeSession(sessionId);

    return result;
  }
}
