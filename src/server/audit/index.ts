import { db } from "../db";
import { assertAllowed, canViewAuditLog, type Actor } from "../permissions";

export type AuditLogFilters = {
  entity?: string;
  action?: string;
  actorId?: string;
};

export async function listAuditLogs(
  actor: Actor,
  filters: AuditLogFilters = {},
) {
  assertAllowed(canViewAuditLog(actor), "Only CEO can view the audit log");

  return db.auditLog.findMany({
    where: {
      ...(filters.entity ? { entity: filters.entity } : {}),
      ...(filters.action ? { action: filters.action } : {}),
      ...(filters.actorId ? { actorId: filters.actorId } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}
