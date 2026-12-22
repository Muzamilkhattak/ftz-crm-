import { Resend } from "resend";
import { getEnv } from "@/lib/env";
import { getBoss } from "@/worker/boss";

export type EmailTemplate = "set-password" | "notification";

export type SendEmailPayload = {
  template: EmailTemplate;
  to: string;
  data: {
    url?: string;
    subject?: string;
    text?: string;
  };
};

export const SEND_EMAIL_QUEUE = "send-email";

export const SEND_EMAIL_OPTIONS = {
  retryLimit: 3,
  retryDelay: 30,
  retryBackoff: true,
} as const;

export async function deliverEmailNow(payload: SendEmailPayload): Promise<void> {
  const env = getEnv();
  const resend = new Resend(env.RESEND_API_KEY);

  const subject =
    payload.template === "set-password"
      ? "Set your Agency CRM password"
      : (payload.data.subject ?? "Agency CRM notification");

  const text =
    payload.template === "set-password"
      ? `Click the link below to set or reset your password:\n\n${payload.data.url ?? ""}\n`
      : (payload.data.text ?? "");

  const result = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: payload.to,
    subject,
    text,
  });

  if (result.error) {
    throw new Error(`Resend failed: ${result.error.message}`);
  }
}

export async function queueEmail(
  template: EmailTemplate,
  to: string,
  data: SendEmailPayload["data"],
): Promise<string | null> {
  const boss = getBoss();
  await boss.start();
  return boss.send(
    SEND_EMAIL_QUEUE,
    { template, to, data } satisfies SendEmailPayload,
    SEND_EMAIL_OPTIONS,
  );
}
