-- Remove obsolete mockId values from existing questions without deleting any question rows.
UPDATE "Question" SET "mockId" = NULL WHERE "mockId" IS NOT NULL;

-- Drop indexes/constraints referencing mockId.
DROP INDEX IF EXISTS "Question_mockId_subject_idx";
DROP INDEX IF EXISTS "Question_subject_mockId_key";

-- Drop the obsolete mockId column.
ALTER TABLE "Question" DROP COLUMN "mockId";
