import { describe, expect, it } from "vitest";
import { getSidebarItems } from "./navigation";

describe("getSidebarItems", () => {
  it("returns all items including Team, Setup, Calendar, and Audit log for CEO", () => {
    const labels = getSidebarItems("ceo").map((i) => i.label);
    expect(labels).toContain("Dashboard");
    expect(labels).toContain("Clients");
    expect(labels).toContain("Projects");
    expect(labels).toContain("Tasks");
    expect(labels).toContain("Calendar");
    expect(labels).toContain("Social calendar");
    expect(labels).toContain("Team");
    expect(labels).toContain("Setup");
    expect(labels).toContain("Audit log");
  });

  it("omits Team and Audit log for Manager", () => {
    const labels = getSidebarItems("manager").map((i) => i.label);
    expect(labels).not.toContain("Team");
    expect(labels).not.toContain("Audit log");
    expect(labels).toContain("Calendar");
    expect(labels).toContain("Setup");
  });

  it("omits Team, Setup, and Audit log for Team Lead", () => {
    const labels = getSidebarItems("team_lead").map((i) => i.label);
    expect(labels).not.toContain("Team");
    expect(labels).not.toContain("Setup");
    expect(labels).not.toContain("Audit log");
    expect(labels).toContain("Approvals");
    expect(labels).toContain("Calendar");
  });

  it("returns scoped items without Approvals or Proposals for Member", () => {
    const labels = getSidebarItems("member").map((i) => i.label);
    expect(labels).not.toContain("Approvals");
    expect(labels).not.toContain("Proposals");
    expect(labels).not.toContain("Team");
    expect(labels).not.toContain("Audit log");
    expect(labels).toContain("My Tasks");
    expect(labels).toContain("Calendar");
  });
});
