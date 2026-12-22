import { db } from "../server/db";

export type ReminderWindow = "24h" | "2h";

export function buildReminderDedupeKey(
  taskId: string,
  window: ReminderWindow,
  dueAt: Date,
): string {
  return `reminder:${taskId}:${window}:${dueAt.toISOString()}`;
}

export async function runRemindersJob(now: Date = new Date()): Promise<number> {
  const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const in2Hours = new Date(now.getTime() + 2 * 60 * 60 * 1000);

  const tasks = await db.task.findMany({
    where: {
      status: { in: ["ASSIGNED", "IN_PROGRESS", "CHANGES_REQUESTED"] },
      assigneeId: { not: null },
      dueAt: { gt: now, lte: in24Hours },
    },
    select: {
      id: true,
      title: true,
      assigneeId: true,
      dueAt: true,
    },
  });

  let createdCount = 0;

  for (const task of tasks) {
    if (!task.assigneeId || !task.dueAt) continue;

    const windows: ReminderWindow[] =
      task.dueAt <= in2Hours ? ["24h", "2h"] : ["24h"];

    for (const window of windows) {
      const dedupeKey = buildReminderDedupeKey(task.id, window, task.dueAt);
      const existing = await db.notification.findUnique({
        where: { dedupeKey },
        select: { id: true },
      });

      if (existing) {
        continue;
      }

      await db.notification.create({
        data: {
          userId: task.assigneeId,
          type: `REMINDER_${window.toUpperCase()}`,
          title: `Task due in ${window}: ${task.title}`,
          link: `/tasks/${task.id}`,
          dedupeKey,
        },
      });
      createdCount += 1;
    }
  }

  return createdCount;
}
