import { describe, expect, it } from "vitest";
import {
  getLockOverdueHealth,
  LOCK_OVERDUE_STALE_MS,
  recordLockOverdueRun,
} from "./heartbeat";

describe("lock-overdue heartbeat (Step 5.5)", () => {
  it("reports healthy within 5 minutes and unhealthy after 5 minutes", () => {
    const t0 = new Date("2026-12-04T12:00:00.000Z");
    recordLockOverdueRun(t0);

    expect(
      getLockOverdueHealth(new Date(t0.getTime() + 60_000)).ok,
    ).toBe(true);

    expect(
      getLockOverdueHealth(
        new Date(t0.getTime() + LOCK_OVERDUE_STALE_MS + 1000),
      ).ok,
    ).toBe(false);
  });
});
