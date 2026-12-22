export type Role = "ceo" | "manager" | "team_lead" | "member";

export type Actor = {
  id: string;
  role: Role;
  teamId?: string | null;
  ledTeamIds?: string[];
};

export class ForbiddenError extends Error {
  constructor(message = "Forbidden") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export function assertAllowed(allowed: boolean, message = "Forbidden"): void {
  if (!allowed) {
    throw new ForbiddenError(message);
  }
}

// 1. Create, disable users; change roles
export function canManageUsers(actor: Actor): boolean {
  return actor.role === "ceo";
}

// 2. Add, edit clients
export function canEditClients(actor: Actor): boolean {
  return actor.role === "ceo" || actor.role === "manager";
}

// 3. View clients
export type ClientViewScope = "all" | "own_team_tasks" | "own_tasks";

export function clientViewScope(actor: Actor): ClientViewScope {
  if (actor.role === "ceo" || actor.role === "manager") return "all";
  if (actor.role === "team_lead") return "own_team_tasks";
  return "own_tasks";
}

// 4. See client fees (retainerAmount)
export function canSeeClientFees(actor: Actor): boolean {
  return actor.role === "ceo" || actor.role === "manager";
}

// 5. Create, assign tasks
export function canCreateOrAssignTask(
  actor: Actor,
  assigneeTeamId?: string | null,
): boolean {
  if (actor.role === "ceo" || actor.role === "manager") return true;
  if (actor.role === "team_lead") {
    return (
      typeof assigneeTeamId === "string" &&
      (actor.ledTeamIds ?? []).includes(assigneeTeamId)
    );
  }
  return false;
}

export function canRequestTask(actor: Actor): boolean {
  return (
    actor.role === "ceo" ||
    actor.role === "manager" ||
    actor.role === "team_lead" ||
    actor.role === "member"
  );
}

// 6. Submit own task
export function canSubmitTask(
  actor: Actor,
  task: { assigneeId: string | null },
): boolean {
  return task.assigneeId !== null && task.assigneeId === actor.id;
}

// 7. Approve, request changes (nobody can approve their own work)
export function canReviewTask(
  actor: Actor,
  task: { assigneeId: string | null; assigneeTeamId?: string | null },
): boolean {
  if (task.assigneeId === actor.id) return false;
  if (actor.role === "ceo" || actor.role === "manager") return true;
  if (actor.role === "team_lead") {
    return (
      typeof task.assigneeTeamId === "string" &&
      (actor.ledTeamIds ?? []).includes(task.assigneeTeamId)
    );
  }
  return false;
}

// 8. Extend, reassign, cancel, unlock
export function canModifyDeadlineOrReassign(actor: Actor): boolean {
  return actor.role === "ceo" || actor.role === "manager";
}

export function canRequestExtension(actor: Actor): boolean {
  return (
    actor.role === "ceo" ||
    actor.role === "manager" ||
    actor.role === "team_lead" ||
    actor.role === "member"
  );
}

// 9. Reports
export type ReportScope = "all" | "own_team" | "own";

export function reportScope(actor: Actor): ReportScope {
  if (actor.role === "ceo" || actor.role === "manager") return "all";
  if (actor.role === "team_lead") return "own_team";
  return "own";
}

// 10. Proposals
export type ProposalPermission = "create_and_send" | "draft" | "none";

export function proposalPermission(actor: Actor): ProposalPermission {
  if (actor.role === "ceo" || actor.role === "manager") return "create_and_send";
  if (actor.role === "team_lead") return "draft";
  return "none";
}

// 11. Audit log
export function canViewAuditLog(actor: Actor): boolean {
  return actor.role === "ceo";
}
