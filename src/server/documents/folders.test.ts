import { describe, expect, it, vi } from "vitest";
import type { Actor } from "../permissions";
import { visibleDocumentsWhere } from "./folders";

vi.mock("../db", () => ({
  db: {},
}));

const ceo: Actor = { id: "u-ceo", role: "ceo" };
const manager: Actor = { id: "u-mgr", role: "manager" };
const teamLead: Actor = { id: "u-tl", role: "team_lead", ledTeamIds: ["t-1"] };
const member: Actor = { id: "u-mem", role: "member", teamId: "t-1" };

describe("document folders & management-only rule (Step 4.3)", () => {
  it("hides MANAGEMENT documents from Team Lead and Member", () => {
    expect(visibleDocumentsWhere(teamLead, "c-1")).toMatchObject({
      visibility: "TEAM",
    });
    expect(visibleDocumentsWhere(member, "c-1")).toMatchObject({
      visibility: "TEAM",
    });
  });

  it("allows CEO and Manager to see all visibilities including MANAGEMENT", () => {
    expect(visibleDocumentsWhere(ceo, "c-1").visibility).toBeUndefined();
    expect(visibleDocumentsWhere(manager, "c-1").visibility).toBeUndefined();
  });
});
