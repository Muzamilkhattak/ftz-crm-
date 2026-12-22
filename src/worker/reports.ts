import type PgBoss from "pg-boss";

export const WEEKLY_REPORTS_QUEUE = "weekly-reports";
export const MONTHLY_REPORT_QUEUE = "monthly-report";

export const WEEKLY_REPORT_CRON = "0 9 * * 1"; // Monday 9:00 PKT
export const MONTHLY_REPORT_CRON = "0 9 1 * *"; // 1st of month, 9:00 PKT
export const REPORT_TIMEZONE = "Asia/Karachi";

export async function registerReportSchedules(boss: PgBoss): Promise<void> {
  await boss.createQueue(WEEKLY_REPORTS_QUEUE);
  await boss.createQueue(MONTHLY_REPORT_QUEUE);

  await boss.schedule(WEEKLY_REPORTS_QUEUE, WEEKLY_REPORT_CRON, undefined, {
    tz: REPORT_TIMEZONE,
  });

  await boss.schedule(MONTHLY_REPORT_QUEUE, MONTHLY_REPORT_CRON, undefined, {
    tz: REPORT_TIMEZONE,
  });
}
