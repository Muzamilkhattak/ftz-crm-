import { describe, expect, it, vi } from "vitest";
import { getKarachiMonthRange } from "../../lib/dates";
import {
  computeMetricsFromSample,
  ON_TIME_REPORT_SQL,
  type SampleTask,
} from "./metrics";

vi.mock("../db", () => ({
  db: {},
}));

describe("reports metrics (Step 3.4)", () => {
  it("uses the exact on-time SQL from Backend Schema", () => {
    expect(ON_TIME_REPORT_SQL).toContain(
      'COALESCE(m."assigneeId", t."assigneeId") AS person',
    );
    expect(ON_TIME_REPORT_SQL).toContain(
      'count(*) FILTER (WHERE t."firstSubmittedAt" <= t."originalDueAt") AS on_time',
    );
    expect(ON_TIME_REPORT_SQL).toContain(
      'AND (t."status" <> \'CANCELLED\' OR m."id" IS NOT NULL)',
    );
  });

  it("handles Asia/Karachi month boundaries and all six metric definitions", () => {
    // November 2026 in Asia/Karachi (UTC+5):
    // Start: 2026-11-01 00:00:00+05:00 = 2026-10-31T19:00:00.000Z
    // End:   2026-12-01 00:00:00+05:00 = 2026-11-30T19:00:00.000Z
    const { start, end } = getKarachiMonthRange(2026, 11);
    expect(start.toISOString()).toBe("2026-10-31T19:00:00.000Z");
    expect(end.toISOString()).toBe("2026-11-30T19:00:00.000Z");

    const now = new Date("2026-12-04T10:00:00.000Z");

    const tasks: SampleTask[] = [
      // Due at exact start of Nov in PKT (2026-11-01 00:00 PKT), submitted on time
      {
        id: "t-start",
        assigneeId: "u1",
        status: "APPROVED",
        originalDueAt: new Date("2026-10-31T19:00:00.000Z"),
        firstSubmittedAt: new Date("2026-10-31T18:30:00.000Z"),
        submittedAt: new Date("2026-10-31T18:30:00.000Z"),
        assignedAt: new Date("2026-10-31T10:30:00.000Z"), // 10h turnaround
        approvedAt: new Date("2026-10-31T20:30:00.000Z"), // 2h review delay
        revisionCount: 0,
        hasMissInPeriod: false,
      },
      // Due at end of Nov in PKT (2026-11-30 23:30 PKT = 2026-11-30T18:30:00Z), missed
      {
        id: "t-end",
        assigneeId: "u1",
        status: "LOCKED",
        originalDueAt: new Date("2026-11-30T18:30:00.000Z"),
        firstSubmittedAt: null,
        submittedAt: null,
        assignedAt: new Date("2026-11-29T18:30:00.000Z"),
        approvedAt: null,
        revisionCount: 2,
        hasMissInPeriod: true,
      },
      // Draft in period: excluded from on-time %
      {
        id: "t-draft",
        assigneeId: "u2",
        status: "DRAFT",
        originalDueAt: new Date("2026-11-15T10:00:00.000Z"),
        firstSubmittedAt: null,
        submittedAt: null,
        assignedAt: null,
        approvedAt: null,
        revisionCount: 0,
        hasMissInPeriod: false,
      },
      // Cancelled without miss: excluded
      {
        id: "t-cancelled",
        assigneeId: "u2",
        status: "CANCELLED",
        originalDueAt: new Date("2026-11-16T10:00:00.000Z"),
        firstSubmittedAt: null,
        submittedAt: null,
        assignedAt: null,
        approvedAt: null,
        revisionCount: 0,
        hasMissInPeriod: false,
      },
      // Due in Dec PKT (2026-12-01 00:00 PKT = 2026-11-30T19:00:00Z): excluded from Nov
      {
        id: "t-dec",
        assigneeId: "u2",
        status: "IN_PROGRESS",
        originalDueAt: new Date("2026-11-30T19:00:00.000Z"),
        firstSubmittedAt: null,
        submittedAt: null,
        assignedAt: null,
        approvedAt: null,
        revisionCount: 0,
        hasMissInPeriod: false,
      },
    ];

    const summary = computeMetricsFromSample(tasks, start, end, now);
    expect(summary.dueCount).toBe(2);
    expect(summary.onTimeCount).toBe(1);
    expect(summary.onTimePercent).toBe(50);
    expect(summary.missedCount).toBe(1);
    expect(summary.revisionRounds).toBe(2);
    expect(summary.avgTurnaroundHours).toBe(10);
    expect(summary.avgReviewDelayHours).toBe(2);
    expect(summary.workloadByPerson).toEqual({ u1: 1, u2: 1 });
  });
});
