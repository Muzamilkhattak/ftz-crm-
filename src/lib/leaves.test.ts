import { describe, expect, it } from "vitest";
import {
  buildEmployeeLeaveSummaries,
  buildLeavesCsv,
  calculateLeaveDays,
  canApplyForLeave,
  canApproveLeaves,
  type LeaveRecordItem,
} from "./leaves";

describe("leave helpers", () => {
  it("allows only CEO and Manager to approve/reject leaves, and blocks CEO from applying", () => {
    expect(canApproveLeaves("ceo")).toBe(true);
    expect(canApproveLeaves("manager")).toBe(true);
    expect(canApproveLeaves("team_lead")).toBe(false);
    expect(canApproveLeaves("member")).toBe(false);

    expect(canApplyForLeave("ceo")).toBe(false);
    expect(canApplyForLeave("manager")).toBe(true);
    expect(canApplyForLeave("team_lead")).toBe(true);
    expect(canApplyForLeave("member")).toBe(true);
  });

  it("calculates inclusive leave days and enforces half-day & validation rules", () => {
    expect(calculateLeaveDays("2026-12-30", "2026-12-30", "CASUAL")).toBe(1);
    expect(calculateLeaveDays("2026-12-28", "2026-12-30", "ANNUAL")).toBe(3);
    expect(calculateLeaveDays("2026-12-30", "2026-12-30", "HALF_DAY")).toBe(0.5);
    expect(() =>
      calculateLeaveDays("2026-12-30", "2026-12-31", "HALF_DAY"),
    ).toThrow();
    expect(() =>
      calculateLeaveDays("2026-12-31", "2026-12-30", "SICK"),
    ).toThrow();
  });

  it("builds accurate per-employee leave summaries and detects on-leave today", () => {
    const employees = [
      { id: "u1", name: "Ali", jobTitle: "Video Editor", teamName: "Video", role: "member" },
      { id: "u2", name: "Sara", jobTitle: "Graphic Designer", teamName: "Design", role: "member" },
    ];
    const records: LeaveRecordItem[] = [
      {
        id: "l1",
        userId: "u1",
        userName: "Ali",
        userJobTitle: "Video Editor",
        userTeamName: "Video",
        type: "SICK",
        startDate: "2026-12-29",
        endDate: "2026-12-31",
        daysCount: 3,
        reason: "Fever",
        status: "APPROVED",
        decidedById: "ceo",
        decidedByName: "CEO",
        decidedAt: "2026-12-28T10:00:00.000Z",
        rejectionReason: null,
        createdAt: "2026-12-28T09:00:00.000Z",
      },
      {
        id: "l2",
        userId: "u1",
        userName: "Ali",
        userJobTitle: "Video Editor",
        userTeamName: "Video",
        type: "HALF_DAY",
        startDate: "2026-12-10",
        endDate: "2026-12-10",
        daysCount: 0.5,
        reason: "Doctor visit",
        status: "APPROVED",
        decidedById: "ceo",
        decidedByName: "CEO",
        decidedAt: "2026-12-09T10:00:00.000Z",
        rejectionReason: null,
        createdAt: "2026-12-09T09:00:00.000Z",
      },
      {
        id: "l3",
        userId: "u2",
        userName: "Sara",
        userJobTitle: "Graphic Designer",
        userTeamName: "Design",
        type: "CASUAL",
        startDate: "2027-01-05",
        endDate: "2027-01-06",
        daysCount: 2,
        reason: "Family event",
        status: "PENDING",
        decidedById: null,
        decidedByName: null,
        decidedAt: null,
        rejectionReason: null,
        createdAt: "2026-12-30T09:00:00.000Z",
      },
    ];

    const summary2026 = buildEmployeeLeaveSummaries(
      employees,
      records,
      2026,
      "2026-12-30",
    );
    const ali = summary2026.find((s) => s.userId === "u1")!;
    expect(ali.totalApprovedDays).toBe(3.5);
    expect(ali.sickDays).toBe(3);
    expect(ali.halfDays).toBe(0.5);
    expect(ali.onLeaveToday).toBe(true);

    const sara = summary2026.find((s) => s.userId === "u2")!;
    expect(sara.totalApprovedDays).toBe(0);
    expect(sara.onLeaveToday).toBe(false);
    expect(sara.pendingCount).toBe(0); // 2027 request excluded from 2026 summary
  });

  it("exports valid escaped CSV for leave records", () => {
    const csv = buildLeavesCsv([
      {
        id: "l1",
        userId: "u1",
        userName: "Ali",
        userJobTitle: "Editor",
        userTeamName: "Video",
        type: "CASUAL",
        startDate: "2026-12-30",
        endDate: "2026-12-31",
        daysCount: 2,
        reason: 'Wedding, "urgent"',
        status: "APPROVED",
        decidedById: "ceo",
        decidedByName: "CEO",
        decidedAt: "2026-12-29T10:00:00.000Z",
        rejectionReason: null,
        createdAt: "2026-12-29T09:00:00.000Z",
      },
    ]);
    expect(csv.split("\r\n")).toHaveLength(2);
    expect(csv).toContain('"Wedding, ""urgent"""');
  });
});
