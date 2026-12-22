import { describe, expect, it, vi } from "vitest";
import type { Actor } from "../permissions";

const { mockTx } = vi.hoisted(() => {
  const tx = {
    task: {
      findUniqueOrThrow: vi.fn(),
      update: vi.fn(),
      create: vi.fn(),
    },
    taskEvent: {
      create: vi.fn(),
    },
    extensionRequest: {
      create: vi.fn(),
    },
    taskMiss: {
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
    },
  };
  return { mockTx: tx };
});

vi.mock("../db", () => ({
  db: {
    $transaction: async <T>(fn: (tx: typeof mockTx) => Promise<T>) => fn(mockTx),
  },
}));

import { cancelTask, extendOrReassignTask } from "./actions";

const manager: Actor = { id: "u-mgr", role: "manager" };
const member: Actor = { id: "u-mem", role: "member", teamId: "t-1" };

describe("task actions (Step 2.6)", () => {
  it("requires a mandatory reason for extend/reassign and cancel", async () => {
    await expect(
      extendOrReassignTask(manager, {
        taskId: "task-1",
        dueAt: new Date(Date.now() + 86_400_000),
        reason: "   ",
      }),
    ).rejects.toThrow(/Reason is mandatory/);

    await expect(
      cancelTask(manager, { taskId: "task-1", reason: "" }),
    ).rejects.toThrow(/Reason is mandatory/);
  });

  it("refuses extend/reassign for Member", async () => {
    await expect(
      extendOrReassignTask(member, {
        taskId: "task-1",
        dueAt: new Date(Date.now() + 86_400_000),
        reason: "Need more time",
      }),
    ).rejects.toThrow(/Only CEO or Manager/);
  });

  it("reassigning a locked task unlocks it to ASSIGNED and never touches task_miss", async () => {
    mockTx.task.findUniqueOrThrow.mockResolvedValueOnce({
      id: "task-1",
      status: "LOCKED",
      dueAt: new Date(Date.now() - 3600_000),
      assigneeId: "u-original",
      reviewerId: "u-rev",
      version: 2,
    });
    mockTx.task.update.mockResolvedValueOnce({
      id: "task-1",
      status: "ASSIGNED",
      assigneeId: "u-new",
      lockedAt: null,
      version: 3,
    });
    mockTx.taskEvent.create.mockResolvedValueOnce({ id: "ev-1" });

    const newDue = new Date(Date.now() + 86_400_000);
    const result = await extendOrReassignTask(manager, {
      taskId: "task-1",
      assigneeId: "u-new",
      dueAt: newDue,
      reason: "Reassigned after miss",
    });

    expect(result.status).toBe("ASSIGNED");
    expect(result.assigneeId).toBe("u-new");
    expect(mockTx.taskMiss.update).not.toHaveBeenCalled();
    expect(mockTx.taskMiss.updateMany).not.toHaveBeenCalled();
    expect(mockTx.taskMiss.delete).not.toHaveBeenCalled();
  });
});
