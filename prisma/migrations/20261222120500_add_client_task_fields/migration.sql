-- Safe additive columns for Client (Section B) and Task (Section D)
ALTER TABLE "client"
  ADD COLUMN IF NOT EXISTS "industry" TEXT,
  ADD COLUMN IF NOT EXISTS "packageName" TEXT,
  ADD COLUMN IF NOT EXISTS "startDate" DATE;

ALTER TABLE "task"
  ADD COLUMN IF NOT EXISTS "projectId" TEXT,
  ADD COLUMN IF NOT EXISTS "groupName" TEXT;

CREATE INDEX IF NOT EXISTS "task_projectId_idx" ON "task"("projectId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'task_projectId_fkey'
  ) THEN
    ALTER TABLE "task"
      ADD CONSTRAINT "task_projectId_fkey"
      FOREIGN KEY ("projectId") REFERENCES "project"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
