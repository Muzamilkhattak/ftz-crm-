import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "../permissions";

const { state, mockTx } = vi.hoisted(() => {
  const s = { status: "SENT", createdTasks: 0 };
  const tx = {
    proposal: {
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { status: string };
          data: { status: string };
        }) => {
          if (s.status !== where.status) return { count: 0 };
          s.status = data.status;
          return { count: 1 };
        },
      ),
      findUniqueOrThrow: vi.fn(async () => ({
        id: "prop-1",
        clientId: "client-1",
        items: [
          {
            serviceItem: {
              template: {
                steps: [
                  { title: "Kickoff", type: "OTHER" },
                  { title: "First shoot", type: "SHOOT" },
                ],
              },
            },
          },
        ],
      })),
    },
    client: {
      update: vi.fn(async () => ({ id: "client-1", status: "ACTIVE" })),
    },
    task: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        s.createdTasks += 1;
        return { id: `task-${s.createdTasks}`, ...data };
      }),
    },
    auditLog: {
      create: vi.fn(async () => ({ id: "audit-1" })),
    },
  };
  return { state: s, mockTx: tx };
});

vi.mock("../db", () => ({
  db: {
    $transaction: async <T>(fn: (tx: typeof mockTx) => Promise<T>) => fn(mockTx),
  },
}));

vi.mock("../notifications/email", () => ({
  queueEmail: vi.fn(async () => "job-1"),
}));

import { acceptProposal } from "./lifecycle";

const ceo: Actor = { id: "u-ceo", role: "ceo" };

describe("proposal lifecycle (Step 4.5)", () => {
  beforeEach(() => {
    state.status = "SENT";
    state.createdTasks = 0;
    vi.clearAllMocks();
  });

  it("activates client, creates DRAFT tasks once, and refuses a second acceptance", async () => {
    const first = await acceptProposal(ceo, "prop-1");
    expect(first.createdTasksCount).toBe(2);
    expect(mockTx.client.update).toHaveBeenCalledWith({
      where: { id: "client-1" },
      data: { status: "ACTIVE" },
    });
    expect(mockTx.task.create).toHaveBeenCalledTimes(2);

    // Second acceptance fails and creates no duplicate tasks
    await expect(acceptProposal(ceo, "prop-1")).rejects.toThrow(
      /already decided/,
    );
    expect(mockTx.task.create).toHaveBeenCalledTimes(2);
  });
});
