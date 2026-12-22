import { db } from "../server/db";
import { recordLockOverdueRun } from "./heartbeat";

export const LOCK_OVERDUE_SQL = `
WITH locked AS (
  UPDATE "task"
  SET "status" = 'LOCKED', "lockedAt" = now(),
      "version" = "version" + 1, "updatedAt" = now()
  WHERE "status" IN ('ASSIGNED','IN_PROGRESS','CHANGES_REQUESTED')
    AND "dueAt" < now()
  RETURNING "id", "assigneeId", "reviewerId", "dueAt"
), miss AS (
  INSERT INTO "task_miss" ("id","taskId","assigneeId","missedDue")
  SELECT gen_random_uuid()::text, "id", "assigneeId", "dueAt" FROM locked
  ON CONFLICT ("taskId","missedDue") DO NOTHING
), ev AS (
  INSERT INTO "task_event" ("id","taskId","action","toValue")
  SELECT gen_random_uuid()::text, "id", 'LOCKED', 'LOCKED' FROM locked
)
SELECT "id", "assigneeId", "reviewerId" FROM locked;
`;

export type LockedTaskRow = {
  id: string;
  assigneeId: string | null;
  reviewerId: string | null;
};

export async function runLockOverdueJob(): Promise<LockedTaskRow[]> {
  const locked = await db.$queryRawUnsafe<LockedTaskRow[]>(LOCK_OVERDUE_SQL);
  recordLockOverdueRun(new Date());

  for (const row of locked) {
    const recipients = Array.from(
      new Set([row.assigneeId, row.reviewerId].filter(Boolean) as string[]),
    );
    if (recipients.length > 0) {
      await db.notification.createMany({
        data: recipients.map((userId) => ({
          userId,
          type: "TASK_LOCKED",
          title: "A task deadline passed and the task is now Locked.",
          link: `/tasks/${row.id}`,
        })),
      });
    }
  }

  return locked;
}
