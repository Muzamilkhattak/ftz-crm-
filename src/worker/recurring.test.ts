import { beforeEach, describe, expect, it, vi } from "vitest";

const { createdKeys, mockDb } = vi.hoisted(() => {
  const keys = new Set<string>();
  const db = {
    recurringRule: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
    task: {
      findUnique: vi.fn(async ({ where }: { where: { occurrenceKey: string } }) =>
        keys.has(where.occurrenceKey) ? { id: "existing" } : null,
      ),
      create: vi.fn(async ({ data }: { data: { occurrenceKey: string } }) => {
        keys.add(data.occurrenceKey);
        return { id: `task-${keys.size}`, ...data };
      }),
    },
  };
  return { createdKeys: keys, mockDb: db };
});

vi.mock("../server/db", () => ({
  db: mockDb,
}));

import { buildOccurrenceKey, runRecurringJob } from "./recurring";

describe("recurring job (Step 2.9)", () => {
  beforeEach(() => {
    createdKeys.clear();
    vi.clearAllMocks();
  });

  it("creates no duplicate task when run twice for the same date", async () => {
    const runDate = new Date("2026-12-04T09:00:00.000Z");
    const rule = {
      id: "rule-1",
      clientId: "client-1",
      assigneeId: "u-mem",
      reviewerId: "u-mgr",
      cron: "weekly",
      active: true,
      nextRunAt: runDate,
      template: {
        steps: [
          { position: 0, title: "Weekly Reel", type: "REEL", dueInDays: 2 },
          { position: 1, title: "Weekly Post", type: "POST", dueInDays: 3 },
        ],
      },
    };

    mockDb.recurringRule.findMany.mockResolvedValue([rule]);
    mockDb.recurringRule.update.mockResolvedValue({});

    const firstCount = await runRecurringJob(runDate);
    expect(firstCount).toBe(2);
    expect(createdKeys.has(buildOccurrenceKey("rule-1", runDate, 0))).toBe(true);
    expect(createdKeys.has(buildOccurrenceKey("rule-1", runDate, 1))).toBe(true);

    // Second run with the same rule/date (e.g. concurrent or retried run)
    const secondCount = await runRecurringJob(runDate);
    expect(secondCount).toBe(0);
    expect(mockDb.task.create).toHaveBeenCalledTimes(2);
  });
});
