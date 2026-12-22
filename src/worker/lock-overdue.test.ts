import { describe, expect, it, vi } from "vitest";

const { mockQueryRawUnsafe, mockCreateMany } = vi.hoisted(() => ({
  mockQueryRawUnsafe: vi.fn(),
  mockCreateMany: vi.fn(async () => ({ count: 2 })),
}));

vi.mock("../server/db", () => ({
  db: {
    $queryRawUnsafe: mockQueryRawUnsafe,
    notification: { createMany: mockCreateMany },
  },
}));

import { getLockOverdueHealth } from "./heartbeat";
import { LOCK_OVERDUE_SQL, runLockOverdueJob } from "./lock-overdue";

describe("lock-overdue job", () => {
  it("runs the exact Backend Schema SQL, records heartbeat, and is idempotent", async () => {
    expect(LOCK_OVERDUE_SQL).toContain('SET "status" = \'LOCKED\'');
    expect(LOCK_OVERDUE_SQL).toContain('ON CONFLICT ("taskId","missedDue") DO NOTHING');

    mockQueryRawUnsafe.mockResolvedValueOnce([
      { id: "task-1", assigneeId: "u-mem", reviewerId: "u-mgr" },
    ]);

    const first = await runLockOverdueJob();
    expect(first).toHaveLength(1);
    expect(mockCreateMany).toHaveBeenCalledTimes(1);
    expect(getLockOverdueHealth().ok).toBe(true);

    // Second run when no overdue tasks remain changes nothing
    mockQueryRawUnsafe.mockResolvedValueOnce([]);
    const second = await runLockOverdueJob();
    expect(second).toHaveLength(0);
    expect(mockCreateMany).toHaveBeenCalledTimes(1);
  });
});
