import { notFound } from "next/navigation";
import { FaShieldHalved } from "react-icons/fa6";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { db } from "@/server/db";
import { canViewAuditLog, type Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ entity?: string; action?: string }>;
}) {
  const { user } = await requireUser();
  const actor = { id: user.id, role: user.role as Role };

  if (!canViewAuditLog(actor)) {
    notFound();
  }

  const filters = await searchParams;
  const entity = filters.entity?.trim() || "";
  const action = filters.action?.trim() || "";

  const logs = await db.auditLog.findMany({
    where: {
      ...(entity ? { entity: { contains: entity, mode: "insensitive" } } : {}),
      ...(action ? { action: { contains: action, mode: "insensitive" } } : {}),
    },
    include: {
      actor: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <AppShell role={actor.role} userName={user.name}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-slate-900">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <FaShieldHalved className="h-5 w-5" />
            </span>
            Activity &amp; Audit Log
          </h1>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 tabular-nums">
            {logs.length} events
          </span>
        </div>

        {/* Filter Form */}
        <form
          method="get"
          className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Entity
            </label>
            <input
              name="entity"
              defaultValue={entity}
              placeholder="e.g. client, task, user"
              className="h-9 rounded-lg border border-slate-200 px-3 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Action
            </label>
            <input
              name="action"
              defaultValue={action}
              placeholder="e.g. CLIENT_CREATED"
              className="h-9 rounded-lg border border-slate-200 px-3 text-xs"
            />
          </div>
          <Button type="submit" size="sm">
            Filter
          </Button>
        </form>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr className="h-10">
                <th className="px-4">Time</th>
                <th className="px-4">Actor</th>
                <th className="px-4">Action</th>
                <th className="px-4">Entity</th>
                <th className="px-4">Entity ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    No activity logs match your filters.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="h-12 hover:bg-slate-50">
                    <td className="px-4 text-xs tabular-nums text-slate-600">
                      {log.createdAt.toISOString().slice(0, 19).replace("T", " ")}
                    </td>
                    <td className="px-4">
                      <div className="font-semibold text-slate-900">
                        {log.actor?.name ?? "System"}
                      </div>
                      {log.actor?.email && (
                        <div className="text-[11px] text-slate-500">
                          {log.actor.email}
                        </div>
                      )}
                    </td>
                    <td className="px-4">
                      <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 text-xs font-medium text-slate-700">
                      {log.entity}
                    </td>
                    <td className="px-4 text-xs text-slate-500">
                      {log.entityId ?? "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
