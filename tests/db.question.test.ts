import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DbQuestionService,
  toDbQuestion,
} from "../src/services/db.question.service.js";
import { ValidationError } from "../src/lib/errors.js";
import { prisma } from "../src/config/prisma.js";

vi.mock("../src/config/prisma.js", () => ({
  prisma: { question: { count: vi.fn(), findMany: vi.fn() } },
}));

const row = {
  id: "uuid-1",
  subject: "mathematics",
  topic: "Algebra",
  question: "1 + 1 = ?",
  answer: "b",
  section: "",
  questionNub: 1,
  hasPassage: false,
  category: null,
  options: { a: "1", b: "2", c: "3", d: "4" },
  solution: "one plus one is two",
  image: null,
  examType: "JAMB",
  examYear: "2026",
  questionType: "objective",
  version: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("DbQuestionService", () => {
  beforeEach(() => {
    vi.mocked(prisma.question.count).mockReset().mockResolvedValue(0);
    vi.mocked(prisma.question.findMany).mockReset();
  });

  it("maps database rows onto the question API shape", () => {
    expect(toDbQuestion(row)).toEqual({
      id: "uuid-1",
      question: "1 + 1 = ?",
      option: { a: "1", b: "2", c: "3", d: "4" },
      section: "",
      image: null,
      answer: "b",
      solution: "one plus one is two",
      examtype: "JAMB",
      examyear: "2026",
      questionType: "objective",
      questionNub: 1,
      hasPassage: 0,
      category: "Algebra",
    });
  });

  it("rejects subjects with no questions in the database", async () => {
    await expect(
      new DbQuestionService().getQuestionsBySubject("astrology"),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects subjects with no questions for getTopicsBySubject", async () => {
    await expect(
      new DbQuestionService().getTopicsBySubject("astrology"),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects subjects with no questions for getYearsBySubject", async () => {
    await expect(
      new DbQuestionService().getYearsBySubject("astrology"),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("topic and year filtering", () => {
  beforeEach(() => {
    vi.mocked(prisma.question.count).mockReset();
    vi.mocked(prisma.question.findMany).mockReset();
  });

  it("passes topic and year into the query", async () => {
    vi.mocked(prisma.question.count).mockResolvedValueOnce(2);
    vi.mocked(prisma.question.findMany).mockResolvedValueOnce([row] as never);

    const res = await new DbQuestionService().getQuestionsBySubject(
      "mathematics",
      5,
      "Algebra",
      "2026",
    );

    expect(prisma.question.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { subject: "mathematics", topic: "Algebra", examYear: "2026" },
      }),
    );
    expect(res.data).toHaveLength(1);
  });

  it("uses a skip window that can reach the tail of the filtered set", async () => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0.999999);
    vi.mocked(prisma.question.count).mockResolvedValueOnce(10);
    vi.mocked(prisma.question.findMany).mockResolvedValueOnce([] as never);

    await new DbQuestionService().getQuestionsBySubject("mathematics", 5);

    expect(prisma.question.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 5 }),
    );
    random.mockRestore();
  });

  it("names the focus when it holds no questions", async () => {
    vi.mocked(prisma.question.count).mockResolvedValueOnce(0);

    await expect(
      new DbQuestionService().getQuestionsBySubject(
        "mathematics",
        5,
        "Algebra",
      ),
    ).rejects.toThrow(/topic "Algebra"/);
  });
});
