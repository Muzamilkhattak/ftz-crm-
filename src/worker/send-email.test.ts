import { describe, expect, it, vi } from "vitest";

const { mockSend, mockStart, mockEmailSend } = vi.hoisted(() => ({
  mockSend: vi.fn(async () => "job-1"),
  mockStart: vi.fn(async () => undefined),
  mockEmailSend: vi.fn(),
}));

vi.mock("@/worker/boss", () => ({
  getBoss: () => ({
    start: mockStart,
    send: mockSend,
  }),
}));

vi.mock("@/lib/env", () => ({
  getEnv: () => ({
    RESEND_API_KEY: "re_test",
    EMAIL_FROM: "noreply@example.com",
  }),
}));

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: mockEmailSend };
  },
}));

import {
  deliverEmailNow,
  queueEmail,
  SEND_EMAIL_OPTIONS,
  SEND_EMAIL_QUEUE,
} from "../server/notifications/email";
import { handleSendEmailJob } from "./send-email";

describe("send-email queue (Step 3.1)", () => {
  it("enqueues emails into pg-boss with retry and backoff", async () => {
    await queueEmail("set-password", "user@example.com", {
      url: "https://example.com/set-password?token=abc",
    });

    expect(mockStart).toHaveBeenCalledTimes(1);
    expect(mockSend).toHaveBeenCalledWith(
      SEND_EMAIL_QUEUE,
      {
        template: "set-password",
        to: "user@example.com",
        data: { url: "https://example.com/set-password?token=abc" },
      },
      expect.objectContaining({
        retryLimit: SEND_EMAIL_OPTIONS.retryLimit,
        retryDelay: SEND_EMAIL_OPTIONS.retryDelay,
        retryBackoff: true,
      }),
    );
  });

  it("throws when Resend returns an error so pg-boss retries the job", async () => {
    mockEmailSend.mockResolvedValueOnce({
      data: null,
      error: { message: "Temporary 503 error" },
    });

    await expect(
      handleSendEmailJob([
        {
          id: "job-1",
          data: {
            template: "set-password",
            to: "user@example.com",
            data: { url: "https://example.com/reset" },
          },
        },
      ]),
    ).rejects.toThrow(/Resend failed: Temporary 503 error/);

    // Subsequent retry succeeds
    mockEmailSend.mockResolvedValueOnce({ data: { id: "email-1" }, error: null });
    await expect(
      deliverEmailNow({
        template: "set-password",
        to: "user@example.com",
        data: { url: "https://example.com/reset" },
      }),
    ).resolves.toBeUndefined();
  });
});
