import { describe, expect, it } from "vitest";
import { getDashboardWidgets } from "./dashboard";

describe("getDashboardWidgets (Step 3.3)", () => {
  it("returns CEO widgets in brief priority order", () => {
    expect(getDashboardWidgets("ceo").map((w) => w.key)).toEqual([
      "agency-on-time",
      "locked-tasks",
      "workload",
      "proposal-pipeline",
      "active-clients",
    ]);
  });

  it("returns Manager widgets with approval queue first", () => {
    expect(getDashboardWidgets("manager").map((w) => w.key)).toEqual([
      "pending-approvals",
      "locked-tasks",
      "due-today",
      "client-status",
      "meetings",
    ]);
  });

  it("returns Team Lead widgets", () => {
    expect(getDashboardWidgets("team_lead").map((w) => w.key)).toEqual([
      "team-tasks",
      "review-queue",
      "workload",
    ]);
  });

  it("returns Member widgets with locked & changes requested first and excludes CEO-only widgets", () => {
    const keys = getDashboardWidgets("member").map((w) => w.key);
    expect(keys).toEqual([
      "locked-tasks",
      "changes-requested",
      "today",
      "this-week",
      "meetings",
    ]);
    expect(keys).not.toContain("agency-on-time");
    expect(keys).not.toContain("proposal-pipeline");
    expect(keys).not.toContain("active-clients");
    expect(keys).not.toContain("workload");
  });
});
