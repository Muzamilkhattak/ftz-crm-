import { describe, expect, it, vi } from "vitest";
import type PgBoss from "pg-boss";
import {
  MONTHLY_REPORT_CRON,
  MONTHLY_REPORT_QUEUE,
  registerReportSchedules,
  REPORT_TIMEZONE,
  WEEKLY_REPORT_CRON,
  WEEKLY_REPORTS_QUEUE,
} from "./reports";
import { exportReportCsv } from "../server/reports/export";

describe("reports schedule & export (Step 3.5)", () => {
  it("schedules weekly (Monday 9:00 PKT) and monthly (1st 9:00 PKT) reports in Asia/Karachi", async () => {
    const mockBoss = {
      createQueue: vi.fn(async () => undefined),
      schedule: vi.fn(async () => undefined),
    } as unknown as PgBoss;

    await registerReportSchedules(mockBoss);

    expect(mockBoss.schedule).toHaveBeenCalledWith(
      WEEKLY_REPORTS_QUEUE,
      WEEKLY_REPORT_CRON,
      undefined,
      { tz: REPORT_TIMEZONE },
    );
    expect(mockBoss.schedule).toHaveBeenCalledWith(
      MONTHLY_REPORT_QUEUE,
      MONTHLY_REPORT_CRON,
      undefined,
      { tz: REPORT_TIMEZONE },
    );
    expect(WEEKLY_REPORT_CRON).toBe("0 9 * * 1");
    expect(MONTHLY_REPORT_CRON).toBe("0 9 1 * *");
    expect(REPORT_TIMEZONE).toBe("Asia/Karachi");
  });

  it("exports report rows as CSV with proper escaping", () => {
    const csv = exportReportCsv([
      {
        person: 'Ali, "Lead"',
        due: 10,
        onTime: 9,
        onTimePercent: "90%",
        missed: 1,
        revisionRounds: 2,
      },
    ]);

    expect(csv).toBe(
      'Person,Due,On time,On-time %,Missed,Revision rounds\n"Ali, ""Lead""",10,9,90%,1,2',
    );
  });
});
