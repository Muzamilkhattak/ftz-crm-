import { db } from "../server/db";

export function buildOccurrenceKey(
  ruleId: string,
  runDate: Date,
  stepPosition: number,
): string {
  const datePart = runDate.toISOString().slice(0, 10);
  return `${ruleId}:${datePart}:${stepPosition}`;
}

export function computeNextRunAt(current: Date, cron: string): Date {
  const next = new Date(current);
  // Simple interval mapping for common schedules; defaults to +7 days.
  if (cron === "daily") {
    next.setUTCDate(next.getUTCDate() + 1);
  } else if (cron === "monthly") {
    next.setUTCMonth(next.getUTCMonth() + 1);
  } else {
    next.setUTCDate(next.getUTCDate() + 7);
  }
  return next;
}

export async function runRecurringJob(now: Date = new Date()): Promise<number> {
  const rules = await db.recurringRule.findMany({
    where: { active: true, nextRunAt: { lte: now } },
    include: {
      template: {
        include: { steps: { orderBy: { position: "asc" } } },
      },
    },
  });

  let createdCount = 0;

  for (const rule of rules) {
    const runDate = rule.nextRunAt;

    for (const step of rule.template.steps) {
      const occurrenceKey = buildOccurrenceKey(rule.id, runDate, step.position);
      const dueAt = new Date(
        runDate.getTime() + step.dueInDays * 24 * 60 * 60 * 1000,
      );

      const existing = await db.task.findUnique({
        where: { occurrenceKey },
        select: { id: true },
      });

      if (existing) {
        continue;
      }

      await db.task.create({
        data: {
          clientId: rule.clientId,
          title: step.title,
          type: step.type,
          status: "ASSIGNED",
          createdById: rule.reviewerId,
          assigneeId: rule.assigneeId,
          reviewerId: rule.reviewerId,
          recurringRuleId: rule.id,
          occurrenceKey,
          dueAt,
          originalDueAt: dueAt,
        },
      });
      createdCount += 1;
    }

    await db.recurringRule.update({
      where: { id: rule.id },
      data: { nextRunAt: computeNextRunAt(runDate, rule.cron) },
    });
  }

  return createdCount;
}
