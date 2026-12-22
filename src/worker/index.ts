import "dotenv/config";
import { validateEnv } from "../lib/env";
import { getBoss } from "./boss";
import { runCleanupJob } from "./cleanup";
import { runLockOverdueJob } from "./lock-overdue";
import { runProposalPdfJob } from "./proposal-pdf";
import { runRecurringJob } from "./recurring";
import { runRemindersJob } from "./reminders";
import { registerReportSchedules } from "./reports";
import { registerSendEmailWorker } from "./send-email";

const LOCK_OVERDUE_QUEUE = "lock-overdue";
const REMINDERS_QUEUE = "reminders";
const RECURRING_QUEUE = "recurring";
const PROPOSAL_PDF_QUEUE = "proposal-pdf";
const CLEANUP_QUEUE = "cleanup";

async function main() {
  validateEnv();

  const boss = getBoss();
  await boss.start();

  // Queues
  await Promise.all([
    boss.createQueue(LOCK_OVERDUE_QUEUE),
    boss.createQueue(REMINDERS_QUEUE),
    boss.createQueue(RECURRING_QUEUE),
    boss.createQueue(PROPOSAL_PDF_QUEUE),
    boss.createQueue(CLEANUP_QUEUE),
  ]);

  // Workers
  await boss.work(LOCK_OVERDUE_QUEUE, async () => {
    await runLockOverdueJob();
  });

  await boss.work(REMINDERS_QUEUE, async () => {
    await runRemindersJob();
  });

  await boss.work(RECURRING_QUEUE, async () => {
    await runRecurringJob();
  });

  await boss.work<{ proposalId: string }>(PROPOSAL_PDF_QUEUE, async (jobs) => {
    for (const job of jobs) {
      await runProposalPdfJob(job.data.proposalId);
    }
  });

  await boss.work(CLEANUP_QUEUE, async () => {
    await runCleanupJob();
  });

  await registerSendEmailWorker(boss);

  // Schedules
  await boss.schedule(LOCK_OVERDUE_QUEUE, "* * * * *");
  await boss.schedule(REMINDERS_QUEUE, "*/5 * * * *");
  await boss.schedule(RECURRING_QUEUE, "*/15 * * * *");
  await boss.schedule(CLEANUP_QUEUE, "0 2 * * *", undefined, {
    tz: "Asia/Karachi",
  });
  await registerReportSchedules(boss);

  console.log("Worker started with all queues and schedules.");

  const shutdown = async () => {
    await boss.stop();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("Worker failed:", err);
  process.exit(1);
});
