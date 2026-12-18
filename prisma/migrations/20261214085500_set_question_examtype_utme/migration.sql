-- Set examType to 'utme' for all existing questions.
UPDATE "Question"
SET "examType" = 'utme'
WHERE "examType" IS DISTINCT FROM 'utme';
