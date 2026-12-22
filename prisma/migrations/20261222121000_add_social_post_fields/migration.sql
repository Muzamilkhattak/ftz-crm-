-- Safe additive columns for Social Media Management (Section F)
ALTER TABLE "task"
  ADD COLUMN IF NOT EXISTS "platform" TEXT,
  ADD COLUMN IF NOT EXISTS "caption" TEXT,
  ADD COLUMN IF NOT EXISTS "postApprovalStatus" TEXT;
