import { db } from "../db";
import type { TaskStatus } from "../../generated/prisma/client";

export const ON_TIME_REPORT_SQL = `
SELECT COALESCE(m."assigneeId", t."assigneeId") AS person,
       count(*) AS due,
       count(*) FILTER (WHERE t."firstSubmittedAt" <= t."originalDueAt") AS on_time
FROM "task" t
LEFT JOIN "task_miss" m
  ON m."taskId" = t."id" AND m."missedDue" = t."originalDueAt"
WHERE t."originalDueAt" >= $1
  AND t."originalDueAt" < LEAST($2::timestamptz, now())
  AND t."status" <> 'DRAFT'
  AND (t."status" <> 'CANCELLED' OR m."id" IS NOT NULL)
GROUP BY 1;
`;

export type OnTimeRow = {
  person: string | null;
  due: bigint | number;
  on_time: bigint | number;
};

export async function queryOnTimeByPerson(start: Date, end: Date) {
  return db.$queryRawUnsafe<OnTimeRow[]>(ON_TIME_REPORT_SQL, start, end);
}

export type SampleTask = {
  id: string;
  assigneeId: string | null;
  status: TaskStatus;
  originalDueAt: Date | null;
  firstSubmittedAt: Date | null;
  submittedAt: Date | null;
  assignedAt: Date | null;
  approvedAt: Date | null;
  revisionCount: number;
  hasMissInPeriod: boolean;
};

export type MetricsSummary = {
  dueCount: number;
  onTimeCount: number;
  onTimePercent: number | null;
  missedCount: number;
  revisionRounds: number;
  avgTurnaroundHours: number | null;
  avgReviewDelayHours: number | null;
  workloadByPerson: Record<string, number>;
};

export function computeMetricsFromSample(
  tasks: SampleTask[],
  periodStart: Date,
  periodEnd: Date,
  now: Date = new Date(),
): MetricsSummary {
  const effectiveEnd = periodEnd < now ? periodEnd : now;

  let dueCount = 0;
  let onTimeCount = 0;
  let missedCount = 0;
  let revisionRounds = 0;
  const turnaroundHours: number[] = [];
  const reviewDelayHours: number[] = [];
  const workloadByPerson: Record<string, number> = {};

  for (const t of tasks) {
    // Workload: open tasks per person right now
    if (
      t.assigneeId &&
      t.status !== "DRAFT" &&
      t.status !== "APPROVED" &&
      t.status !== "CANCELLED"
    ) {
      workloadByPerson[t.assigneeId] = (workloadByPerson[t.assigneeId] ?? 0) + 1;
    }

    if (t.hasMissInPeriod) {
      missedCount += 1;
    }

    const inPeriod =
      t.originalDueAt !== null &&
      t.originalDueAt >= periodStart &&
      t.originalDueAt < effectiveEnd;

    const includedInOnTime =
      inPeriod &&
      t.status !== "DRAFT" &&
      (t.status !== "CANCELLED" || t.hasMissInPeriod);

    if (includedInOnTime && t.originalDueAt) {
      dueCount += 1;
      if (t.firstSubmittedAt && t.firstSubmittedAt <= t.originalDueAt) {
        onTimeCount += 1;
      }
      revisionRounds += t.revisionCount;
    }

    if (t.approvedAt && t.assignedAt) {
      turnaroundHours.push(
        (t.approvedAt.getTime() - t.assignedAt.getTime()) / 3_600_000,
      );
    }

    if (t.approvedAt && t.submittedAt) {
      reviewDelayHours.push(
        (t.approvedAt.getTime() - t.submittedAt.getTime()) / 3_600_000,
      );
    }
  }

  const avg = (arr: number[]) =>
    arr.length === 0 ? null : arr.reduce((a, b) => a + b, 0) / arr.length;

  return {
    dueCount,
    onTimeCount,
    onTimePercent:
      dueCount === 0 ? null : Math.round((onTimeCount / dueCount) * 1000) / 10,
    missedCount,
    revisionRounds,
    avgTurnaroundHours: avg(turnaroundHours),
    avgReviewDelayHours: avg(reviewDelayHours),
    workloadByPerson,
  };
}
