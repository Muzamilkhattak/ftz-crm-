import type PgBoss from "pg-boss";
import {
  deliverEmailNow,
  SEND_EMAIL_QUEUE,
  type SendEmailPayload,
} from "../server/notifications/email";

export async function handleSendEmailJob(
  jobs: { id: string; data: SendEmailPayload }[],
): Promise<void> {
  for (const job of jobs) {
    await deliverEmailNow(job.data);
  }
}

export async function registerSendEmailWorker(boss: PgBoss): Promise<void> {
  await boss.createQueue(SEND_EMAIL_QUEUE);
  await boss.work<SendEmailPayload>(SEND_EMAIL_QUEUE, handleSendEmailJob);
}
