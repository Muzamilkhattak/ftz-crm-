import {
  FaCheck,
  FaCircleCheck,
  FaClock,
  FaLock,
  FaTriangleExclamation,
  FaUser,
} from "react-icons/fa6";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { db } from "@/server/db";
import { canReviewTask, type Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import { approveTaskAction } from "./actions";

export default async function ApprovalsPage() {
  const { user } = await requireUser();
  const role = user.role as Role;

  if (role === "member") {
    return (
      <AppShell role={role} userName={user.name}>
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
          <FaLock className="mx-auto mb-4 h-12 w-12 text-slate-400" />
          <h1 className="text-xl font-bold text-slate-800">Access restricted</h1>
          <p className="mt-2 text-sm text-slate-600">
            Approvals are only available to Team Leads, Managers, and the CEO.
          </p>
        </div>
      </AppShell>
    );
  }

  const ledTeams =
    role === "team_lead"
      ? await db.team.findMany({
          where: { leadId: user.id },
          select: { id: true },
        })
      : [];
  const ledTeamIds = ledTeams.map((t) => t.id);

  const reviewTasks = await db.task.findMany({
    where: {
      status: "IN_REVIEW",
      ...(role === "team_lead"
        ? { assignee: { teamId: { in: ledTeamIds } } }
        : {}),
    },
    select: {
      id: true,
      title: true,
      assigneeId: true,
      assignee: { select: { name: true, teamId: true } },
      dueAt: true,
    },
    orderBy: { submittedAt: "asc" },
  });

  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <h1 className="flex items-center gap-3 text-[36px] font-bold text-green-600">
            <FaCircleCheck className="h-9 w-9" />
            Task Approvals
          </h1>
          <div className="text-right">
            <div className="text-[28px] font-bold text-blue-600">
              {reviewTasks.length}
            </div>
            <div className="text-sm font-semibold text-gray-600">
              Pending Review
            </div>
          </div>
        </div>

        {reviewTasks.length === 0 ? (
          <div className="rounded-2xl border-2 border-blue-300 bg-blue-50 p-12 text-center shadow-lg">
            <FaCircleCheck className="mx-auto mb-6 h-20 w-20 text-blue-500" />
            <p className="text-[24px] font-semibold text-blue-800">
              All Caught Up
            </p>
            <p className="mt-3 text-lg text-blue-600">
              No tasks waiting for review at the moment.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {reviewTasks.map((t) => {
              const allowed = canReviewTask(
                { id: user.id, role, ledTeamIds },
                {
                  assigneeId: t.assigneeId,
                  assigneeTeamId: t.assignee?.teamId ?? null,
                },
              );

              const isOverdue = t.dueAt && new Date(t.dueAt) < new Date();
              const borderColor = isOverdue
                ? "border-red-400"
                : "border-yellow-400";
              const bgColor = isOverdue ? "bg-red-50" : "bg-yellow-50";

              return (
                <div
                  key={t.id}
                  className={`flex flex-wrap items-center justify-between gap-6 rounded-2xl border-2 ${borderColor} ${bgColor} p-6 shadow-lg transition-all hover:shadow-xl`}
                >
                  <div className="flex-1 space-y-2">
                    <h3 className="text-[20px] font-bold leading-tight text-gray-800">
                      {t.title}
                    </h3>
                    <div className="mt-2 flex flex-wrap items-center gap-4">
                      <div className="flex items-center gap-2 text-base font-semibold text-gray-700">
                        <FaUser className="h-4 w-4 text-blue-600" />
                        {t.assignee?.name ?? "Unassigned"}
                      </div>
                      {t.dueAt && (
                        <div
                          className={`flex items-center gap-2 text-base font-semibold ${
                            isOverdue ? "text-red-700" : "text-orange-700"
                          }`}
                        >
                          <FaClock className="h-4 w-4" />
                          Due: {new Date(t.dueAt).toLocaleDateString()}
                          {isOverdue && (
                            <span className="ml-1 inline-flex items-center gap-1">
                              <FaTriangleExclamation className="h-4 w-4" />
                              OVERDUE
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {allowed ? (
                      <form action={approveTaskAction}>
                        <input type="hidden" name="taskId" value={t.id} />
                        <Button
                          type="submit"
                          size="lg"
                          className="h-14 rounded-xl bg-green-600 px-8 text-lg font-bold shadow-lg hover:bg-green-700"
                        >
                          <FaCheck className="mr-2 h-5 w-5" />
                          Approve Task
                        </Button>
                      </form>
                    ) : (
                      <div className="rounded-xl border-2 border-gray-400 bg-gray-200 px-6 py-3">
                        <span className="flex items-center gap-2 text-base font-semibold text-gray-600">
                          <FaLock className="h-4 w-4" />
                          Cannot approve own task
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
