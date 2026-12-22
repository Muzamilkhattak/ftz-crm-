-- CreateTable
CREATE TABLE "task_submission" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "links" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "task_submission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "task_submission_taskId_key" ON "task_submission"("taskId");

-- CreateIndex
CREATE INDEX "task_submission_taskId_idx" ON "task_submission"("taskId");

-- AddForeignKey
ALTER TABLE "task_submission" ADD CONSTRAINT "task_submission_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "task"("id") ON DELETE CASCADE ON UPDATE CASCADE;
