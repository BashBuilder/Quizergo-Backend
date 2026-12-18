-- Add questionType column ('objective' | 'theory'), defaulting existing records to 'objective'.
ALTER TABLE "Question" ADD COLUMN "questionType" TEXT NOT NULL DEFAULT 'objective';

-- Index for filtering questions by subject and questionType.
CREATE INDEX "Question_subject_questionType_idx" ON "Question"("subject", "questionType");
