import z from "zod";

export const questionQuerySchema = z.object({
  duration: z.coerce.number("Duration must be type number").optional(),
  subject: z.union([
    z.string("Subject must be type string"),
    z.array(z.string("Subject must be type string")),
  ]),
  limit: z.coerce.number("Question must be type number").optional(),
  topic: z.string("Topic must be type string").optional(),
  year: z.string("Year must be type string").optional(),
});

export const subjectOnlyQuerySchema = z.object({
  subject: z.union([
    z.string("Subject must be type string"),
    z.array(z.string("Subject must be type string")),
  ]),
});

export const gradeScoreSchema = z.object({
  subject: z.string("Subject is required").min(1, "Subject is required"),
  answers: z
    .record(
      z.string("Question ID is required"),
      z.string("Answer is required"),
    )
    .refine(
      (val) => Object.keys(val).length > 0,
      "At least one answer is required",
    ),
});

export type GradeScoreInput = z.infer<typeof gradeScoreSchema>;
