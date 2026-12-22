import { describe, expect, it } from "vitest";
import {
  canCreateOrAssignTask,
  canEditClients,
  canManageUsers,
  canModifyDeadlineOrReassign,
  canRequestExtension,
  canRequestTask,
  canReviewTask,
  canSeeClientFees,
  canSubmitTask,
  canViewAuditLog,
  clientViewScope,
  proposalPermission,
  reportScope,
  type Actor,
} from "./permissions";

const ceo: Actor = { id: "u-ceo", role: "ceo" };
const manager: Actor = { id: "u-mgr", role: "manager" };
const teamLead: Actor = {
  id: "u-tl",
  role: "team_lead",
  teamId: "team-1",
  ledTeamIds: ["team-1"],
};
const member: Actor = { id: "u-mem", role: "member", teamId: "team-1" };

describe("permissions table", () => {
  it("1. Create, disable users; change roles", () => {
    expect(canManageUsers(ceo)).toBe(true);
    expect(canManageUsers(manager)).toBe(false);
    expect(canManageUsers(teamLead)).toBe(false);
    expect(canManageUsers(member)).toBe(false);
  });

  it("2. Add, edit clients", () => {
    expect(canEditClients(ceo)).toBe(true);
    expect(canEditClients(manager)).toBe(true);
    expect(canEditClients(teamLead)).toBe(false);
    expect(canEditClients(member)).toBe(false);
  });

  it("3. View clients", () => {
    expect(clientViewScope(ceo)).toBe("all");
    expect(clientViewScope(manager)).toBe("all");
    expect(clientViewScope(teamLead)).toBe("own_team_tasks");
    expect(clientViewScope(member)).toBe("own_tasks");
  });

  it("4. See client fees", () => {
    expect(canSeeClientFees(ceo)).toBe(true);
    expect(canSeeClientFees(manager)).toBe(true);
    expect(canSeeClientFees(teamLead)).toBe(false);
    expect(canSeeClientFees(member)).toBe(false);
  });

  it("5. Create, assign tasks (and request)", () => {
    expect(canCreateOrAssignTask(ceo, "team-2")).toBe(true);
    expect(canCreateOrAssignTask(manager, "team-2")).toBe(true);
    expect(canCreateOrAssignTask(teamLead, "team-1")).toBe(true);
    expect(canCreateOrAssignTask(teamLead, "team-2")).toBe(false);
    expect(canCreateOrAssignTask(member, "team-1")).toBe(false);

    expect(canRequestTask(ceo)).toBe(true);
    expect(canRequestTask(manager)).toBe(true);
    expect(canRequestTask(teamLead)).toBe(true);
    expect(canRequestTask(member)).toBe(true);
  });

  it("6. Submit own task", () => {
    expect(canSubmitTask(ceo, { assigneeId: ceo.id })).toBe(true);
    expect(canSubmitTask(manager, { assigneeId: manager.id })).toBe(true);
    expect(canSubmitTask(teamLead, { assigneeId: teamLead.id })).toBe(true);
    expect(canSubmitTask(member, { assigneeId: member.id })).toBe(true);
    expect(canSubmitTask(member, { assigneeId: "other" })).toBe(false);
  });

  it("7. Approve, request changes (never self-review)", () => {
    expect(canReviewTask(ceo, { assigneeId: member.id, assigneeTeamId: "team-2" })).toBe(true);
    expect(canReviewTask(manager, { assigneeId: member.id, assigneeTeamId: "team-2" })).toBe(true);
    expect(canReviewTask(teamLead, { assigneeId: member.id, assigneeTeamId: "team-1" })).toBe(true);
    expect(canReviewTask(teamLead, { assigneeId: member.id, assigneeTeamId: "team-2" })).toBe(false);
    expect(canReviewTask(member, { assigneeId: "other", assigneeTeamId: "team-1" })).toBe(false);

    // Self-review is always refused
    expect(canReviewTask(ceo, { assigneeId: ceo.id, assigneeTeamId: "team-1" })).toBe(false);
    expect(canReviewTask(manager, { assigneeId: manager.id, assigneeTeamId: "team-1" })).toBe(false);
    expect(canReviewTask(teamLead, { assigneeId: teamLead.id, assigneeTeamId: "team-1" })).toBe(false);
  });

  it("8. Extend, reassign, cancel, unlock (and request)", () => {
    expect(canModifyDeadlineOrReassign(ceo)).toBe(true);
    expect(canModifyDeadlineOrReassign(manager)).toBe(true);
    expect(canModifyDeadlineOrReassign(teamLead)).toBe(false);
    expect(canModifyDeadlineOrReassign(member)).toBe(false);

    expect(canRequestExtension(ceo)).toBe(true);
    expect(canRequestExtension(manager)).toBe(true);
    expect(canRequestExtension(teamLead)).toBe(true);
    expect(canRequestExtension(member)).toBe(true);
  });

  it("9. Reports", () => {
    expect(reportScope(ceo)).toBe("all");
    expect(reportScope(manager)).toBe("all");
    expect(reportScope(teamLead)).toBe("own_team");
    expect(reportScope(member)).toBe("own");
  });

  it("10. Proposals", () => {
    expect(proposalPermission(ceo)).toBe("create_and_send");
    expect(proposalPermission(manager)).toBe("create_and_send");
    expect(proposalPermission(teamLead)).toBe("draft");
    expect(proposalPermission(member)).toBe("none");
  });

  it("11. Audit log", () => {
    expect(canViewAuditLog(ceo)).toBe(true);
    expect(canViewAuditLog(manager)).toBe(false);
    expect(canViewAuditLog(teamLead)).toBe(false);
    expect(canViewAuditLog(member)).toBe(false);
  });
});
