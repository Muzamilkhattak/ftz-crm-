import { beforeEach, describe, expect, it, vi } from "vitest";

const { dedupeKeys, mockDb } = vi.hoisted(() => {
  const keys = new Set<string>();
  const db = {
    task: {
      findMany: vi.fn(),
    },
    notification: {
      findUnique: vi.fn(async ({ where }: { where: { dedupeKey: string } }) =>
        keys.has(where.dedupeKey) ? { id: "existing" } : null,
      ),
      create: vi.fn(async ({ data }: { data: { dedupeKey: string } }) => {
        keys.add(data.dedupeKey);
        return { id: `notif-${keys.size}`, ...data };
      }),
    },
  };
  return { dedupeKeys: keys, mockDb: db };
});

vi.mock("../server/db", () => ({
  db: mockDb,
}));

import { buildReminderDedupeKey, runRemindersJob } from "./reminders";

describe("reminders job (Step 3.2)", () => {
  beforeEach(() => {
    dedupeKeys.clear();
    vi.clearAllMocks();
  });

  it("sends each 24h and 2h reminder once even when run twice", async () => {
    const now = new Date("2026-12-04T10:00:00.000Z");
    const dueIn10Hours = new Date("2026-12-04T20:00:00.000Z");
    const dueIn1Hour = new Date("2026-12-04T11:00:00.000Z");

    mockDb.task.findMany.mockResolvedValue([
      { id: "t1", title: "Reel edit", assigneeId: "u1", dueAt: dueIn10Hours },
      { id: "t2", title: "Client post", assigneeId: "u2", dueAt: dueIn1Hour },
    ]);

    const firstRun = await runRemindersJob(now);
    // t1 gets 24h (1), t2 gets 24h + 2h (2) => 3 total
    expect(firstRun).toBe(3);
    expect(dedupeKeys.has(buildReminderDedupeKey("t1", "24h", dueIn10Hours))).toBe(true);
    expect(dedupeKeys.has(buildReminderDedupeKey("t2", "24h", dueIn1Hour))).toBe(true);
    expect(dedupeKeys.has(buildReminderDedupeKey("t2", "2h", dueIn1Hour))).toBe(true);

    // Second run 5 minutes later: no duplicates
    const secondRun = await runRemindersJob(new Date(now.getTime() + 5 * 60 * 1000));
    expect(secondRun).toBe(0);
    expect(mockDb.notification.create).toHaveBeenCalledTimes(3);
  });
});
