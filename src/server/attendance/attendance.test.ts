import { describe, expect, it, vi } from "vitest";

vi.mock("../db", () => ({
  db: {},
}));

import {
  classifyCheckInStatus,
  formatDurationShort,
  formatDurationTimer,
  getKarachiAttendanceDateKey,
} from "./index";

describe("daily attendance (Asia/Karachi 10:00 shift, 10:30 late cutoff)", () => {
  it("marks check-in at 10:00 AM and 10:30 AM PKT as PRESENT", () => {
    // 10:00 AM PKT = 05:00 UTC
    expect(classifyCheckInStatus(new Date("2026-12-10T05:00:00.000Z"))).toBe(
      "PRESENT",
    );
    // 10:30 AM PKT = 05:30 UTC
    expect(classifyCheckInStatus(new Date("2026-12-10T05:30:00.000Z"))).toBe(
      "PRESENT",
    );
  });

  it("marks check-in after 10:30 AM PKT (10:31 AM) as LATE", () => {
    // 10:31 AM PKT = 05:31 UTC
    expect(classifyCheckInStatus(new Date("2026-12-10T05:31:00.000Z"))).toBe(
      "LATE",
    );
  });

  it("computes the Asia/Karachi date key across midnight UTC", () => {
    // 2026-12-10 20:00 UTC = 2026-12-11 01:00 PKT
    expect(
      getKarachiAttendanceDateKey(new Date("2026-12-10T20:00:00.000Z")),
    ).toBe("2026-12-11");
  });

  it("formats shift timer and short duration accurately", () => {
    expect(formatDurationTimer(3_661_000)).toBe("01:01:01");
    expect(formatDurationShort(3_661_000)).toBe("1h 1m");
    expect(formatDurationShort(900_000)).toBe("15m");
  });
});
