import Link from "next/link";
import {
  FaCalendarDay,
  FaCheck,
  FaClock,
  FaPlus,
  FaSquareCheck,
  FaTriangleExclamation,
} from "react-icons/fa6";
import { AppShell } from "@/components/app-shell";
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import { MyTasksWrapper } from "./wrapper";

export const dynamic = "force-dynamic";

export default async function MyTasksPage() {
  const { user } = await requireUser();
  const role = user.role as Role;

  const tasks = await db.task.findMany({
    where: {
      OR: [{ assigneeId: user.id }, { reviewerId: user.id }],
    },
    include: {
      client: { select: { company: true } },
      assignee: { select: { id: true, name: true, teamId: true } },
      reviewer: { select: { id: true, name: true } },
      submission: true,
      documents: {
        where: { deletedAt: null },
        include: {
          versions: {
            orderBy: { versionNo: 'desc' },
            take: 1,
            include: { uploadedBy: { select: { name: true } } },
          },
        },
        orderBy: { createdAt: 'desc' },
      },
      comments: {
        include: { author: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 5,
      },
    },
    orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
  });

  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const tomorrow = new Date(now);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const tomorrowIso = tomorrow.toISOString().slice(0, 10);

  // Count across all tasks in this user's My Tasks scope (assigned + reviewing)
  const scopedTasks = tasks;
  const newTodayCount = scopedTasks.filter(
    (t) => t.createdAt.toISOString().slice(0, 10) === todayIso,
  ).length;
  const dueTodayCount = scopedTasks.filter(
    (t) => t.dueAt && t.dueAt.toISOString().slice(0, 10) === todayIso,
  ).length;
  const completedCount = scopedTasks.filter(
    (t) => t.status === "APPROVED",
  ).length;
  const pendingCount = scopedTasks.filter((t) =>
    ["DRAFT", "ASSIGNED", "IN_PROGRESS", "IN_REVIEW", "CHANGES_REQUESTED"].includes(
      t.status,
    ),
  ).length;
  const overdueCount = scopedTasks.filter(
    (t) =>
      t.dueAt &&
      t.dueAt < now &&
      !["APPROVED", "CANCELLED"].includes(t.status),
  ).length;

  // Group tasks by day (which day each task belongs to)
  const byDayMap = new Map<
    string,
    { label: string; total: number; done: number; pending: number }
  >();
  for (const t of scopedTasks) {
    const key = t.dueAt ? t.dueAt.toISOString().slice(0, 10) : "no-date";
    const label =
      key === todayIso
        ? `Today (${key})`
        : key === tomorrowIso
          ? `Tomorrow (${key})`
          : key === "no-date"
            ? "No due date"
            : key;
    const entry = byDayMap.get(key) ?? { label, total: 0, done: 0, pending: 0 };
    entry.total += 1;
    if (t.status === "APPROVED") entry.done += 1;
    else if (t.status !== "CANCELLED") entry.pending += 1;
    byDayMap.set(key, entry);
  }
  const dailySummary = Array.from(byDayMap.entries())
    .sort(([a], [b]) => {
      if (a === "no-date") return 1;
      if (b === "no-date") return -1;
      return a.localeCompare(b);
    })
    .slice(0, 7);

  return (
    <AppShell role={role} userName={user.name}>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md">
              <FaSquareCheck className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-3xl font-bold text-slate-900">My Tasks</h1>
              <p className="text-sm text-slate-500">
                Daily assigned tasks, completed vs pending counts &amp; schedule by day
              </p>
            </div>
          </div>
          <Link
            href="/tasks/new"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
          >
            <FaPlus className="h-3.5 w-3.5" />
            New Task
          </Link>
        </div>

        {/* Daily KPI Summary */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 shadow-sm">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-700">
              <FaPlus className="h-3 w-3" />
              New Today
            </div>
            <div className="mt-1.5 text-3xl font-bold tabular-nums text-blue-700">
              {newTodayCount}
            </div>
          </div>

          <div className="rounded-2xl border border-purple-200 bg-purple-50 p-4 shadow-sm">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-purple-700">
              <FaCalendarDay className="h-3 w-3" />
              Due Today
            </div>
            <div className="mt-1.5 text-3xl font-bold tabular-nums text-purple-700">
              {dueTodayCount}
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <FaCheck className="h-3 w-3" />
              Completed
            </div>
            <div className="mt-1.5 text-3xl font-bold tabular-nums text-emerald-700">
              {completedCount}
            </div>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700">
              <FaClock className="h-3 w-3" />
              Pending
            </div>
            <div className="mt-1.5 text-3xl font-bold tabular-nums text-amber-700">
              {pendingCount}
            </div>
          </div>

          <div className="col-span-2 rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm sm:col-span-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-red-700">
              <FaTriangleExclamation className="h-3 w-3" />
              Overdue
            </div>
            <div className="mt-1.5 text-3xl font-bold tabular-nums text-red-700">
              {overdueCount}
            </div>
          </div>
        </div>

        {/* Day-by-Day Breakdown */}
        {dailySummary.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-sm font-bold text-slate-900">
              Progress by Day
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {dailySummary.map(([key, day]) => (
                <div
                  key={key}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                >
                  <div className="text-xs font-bold text-slate-800">
                    {day.label}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-emerald-700">
                      {day.done} completed
                    </span>
                    <span className="text-amber-700">
                      {day.pending} pending
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{
                        width: `${
                          day.total === 0
                            ? 0
                            : Math.round((day.done / day.total) * 100)
                        }%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <MyTasksWrapper tasks={tasks} currentUser={user} />
      </div>
    </AppShell>
  );
}
