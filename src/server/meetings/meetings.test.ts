import { describe, expect, it, vi } from "vitest";
import type { Actor } from "../permissions";

const { mockTx } = vi.hoisted(() => ({
  mockTx: {
    task: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: "task-1",
        ...data,
      })),
    },
    taskEvent: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: "ev-1",
        ...data,
      })),
    },
  },
}));

vi.mock("../db", () => ({
  db: {
    $transaction: async <T>(fn: (tx: typeof mockTx) => Promise<T>) => fn(mockTx),
  },
}));

import { createTaskFromMeetingActionItem } from "./index";

const manager: Actor = { id: "u-mgr", role: "manager" };

describe("meetings (Step 4.2)", () => {
  it("creates a DRAFT task linked back to meetingId in one click", async () => {
    const task = await createTaskFromMeetingActionItem(manager, {
      meetingId: "meet-42",
      title: "Send revised media plan",
      clientId: "client-1",
    });

    expect(task.meetingId).toBe("meet-42");
    expect(task.status).toBe("DRAFT");
    expect(mockTx.taskEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        taskId: "task-1",
        action: "CREATED_FROM_MEETING",
        fromValue: "meet-42",
      }),
    });
  });
});
