"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaArrowRotateRight,
  FaBolt,
  FaBriefcase,
  FaBullhorn,
  FaChartColumn,
  FaCircleCheck,
  FaClock,
  FaHourglassHalf,
  FaMagnifyingGlass,
  FaPlus,
  FaTriangleExclamation,
  FaUserCheck,
  FaUsers,
} from "react-icons/fa6";
import type {
  CeoLiveDashboardData,
  LivePeriod,
} from "@/server/dashboard/ceo-live";
import type { Role } from "@/server/permissions";
import { MetricCard } from "./metric-card";
import { ClientsCommandSection } from "./clients-command-section";
import {
  SimpleBarChart,
  SimpleMemberBarChart,
  SimplePieChart,
} from "./simple-charts";
import {
  ArrowRelay,
  ColorSelect,
  DirectionFillButton,
  DirectionFillLink,
  LetterRoll,
  SelectionHopTabs,
} from "@/components/ui/interactive-effects";
import { cn } from "@/lib/utils";

const PERIOD_TABS = [
  { id: "week", label: "Weekly" },
  { id: "month", label: "Monthly" },
  { id: "quarter", label: "Quarter" },
  { id: "all", label: "All Time" },
];

const STATUS_STYLE: Record<string, string> = {
  APPROVED: "bg-emerald-100 text-emerald-700",
  LOCKED: "bg-emerald-100 text-emerald-700",
  IN_REVIEW: "bg-amber-100 text-amber-700",
  IN_PROGRESS: "bg-blue-100 text-blue-700",
  ASSIGNED: "bg-indigo-100 text-indigo-700",
  CHANGES_REQUESTED: "bg-rose-100 text-rose-700",
  DRAFT: "bg-slate-100 text-slate-600",
  CANCELLED: "bg-slate-100 text-slate-500",
};

function timeAgo(iso: string): string {
  const diffSec = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 1000),
  );
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function CeoLiveDashboard({
  initialData,
  role,
}: {
  initialData: CeoLiveDashboardData;
  role: Role;
}) {
  const [data, setData] = useState<CeoLiveDashboardData>(initialData);
  const [period, setPeriod] = useState<LivePeriod>(initialData.period);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");
  const [lastSyncedLabel, setLastSyncedLabel] = useState("Live");

  const fetchLive = useCallback(
    async (targetPeriod: LivePeriod, showSpinner = false) => {
      if (showSpinner) setIsRefreshing(true);
      try {
        const res = await fetch(`/api/dashboard/live?period=${targetPeriod}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as CeoLiveDashboardData;
        setData(json);
        setLastSyncedLabel(
          `Updated ${new Date(json.updatedAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })}`,
        );
      } catch {
        // Keep displaying last known good snapshot
      } finally {
        if (showSpinner) setIsRefreshing(false);
      }
    },
    [],
  );

  // Auto-poll every 10 seconds when tab is visible + listen for CRM mutations
  useEffect(() => {
    const onMutation = () => {
      void fetchLive(period, false);
    };
    window.addEventListener("crm:data-updated", onMutation);

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchLive(period, false);
      }
    }, 10_000);

    return () => {
      window.removeEventListener("crm:data-updated", onMutation);
      clearInterval(interval);
    };
  }, [fetchLive, period]);

  const handlePeriodChange = (id: string) => {
    const next = id as LivePeriod;
    setPeriod(next);
    void fetchLive(next, true);
  };

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return data.memberReports;
    return data.memberReports.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        (m.jobTitle ?? "").toLowerCase().includes(q) ||
        (m.teamName ?? "").toLowerCase().includes(q),
    );
  }, [data.memberReports, memberSearch]);

  const headingTitle =
    role === "ceo"
      ? "CEO Live Command Center"
      : role === "manager"
        ? "Manager Live Dashboard"
        : "Team Live Dashboard";

  return (
    <div className="space-y-7 pb-10">
      {/* Header + Real-Time Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-[var(--fx-accent)] sm:gap-3 sm:text-[30px]">
              <span className="fx-square-fill inline-flex rounded-xl bg-[var(--fx-accent-soft)] p-2.5 text-[var(--fx-accent)]">
                <FaChartColumn className="h-6 w-6" />
              </span>
              <LetterRoll text={headingTitle} />
            </h1>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
              </span>
              LIVE • {lastSyncedLabel}
            </span>
          </div>
          <p className="mt-1.5 text-sm font-medium text-slate-500">
            Real-time agency activity, 3D analytics &amp; per-member{" "}
            {period === "week"
              ? "weekly"
              : period === "month"
                ? "monthly"
                : period === "quarter"
                  ? "quarterly"
                  : "all-time"}{" "}
            task reports (auto-updates every 10s).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SelectionHopTabs
            items={PERIOD_TABS}
            value={period}
            onChange={handlePeriodChange}
          />
          <ColorSelect />
          <DirectionFillButton
            onClick={() => void fetchLive(period, true)}
            className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--fx-accent)] bg-white px-4 py-2 text-sm font-bold text-[var(--fx-accent)] shadow-sm"
          >
            <FaArrowRotateRight
              className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")}
            />
            <LetterRoll text="Refresh" />
          </DirectionFillButton>
          {role === "ceo" && (
            <DirectionFillLink
              href="/announcements"
              className="group inline-flex items-center gap-2 rounded-xl border-2 border-amber-500 bg-amber-50 px-4 py-2 text-sm font-bold text-amber-700 shadow-sm"
            >
              <FaBullhorn className="h-3.5 w-3.5" />
              <LetterRoll text="Announcements" />
            </DirectionFillLink>
          )}
          <DirectionFillLink
            href="/tasks/new"
            className="group inline-flex items-center gap-2 rounded-xl border-2 border-[var(--fx-accent)] bg-white px-4 py-2 text-sm font-bold text-[var(--fx-accent)] shadow-sm"
          >
            <FaPlus className="h-3.5 w-3.5" />
            <LetterRoll text="Assign Task" />
            <ArrowRelay />
          </DirectionFillLink>
        </div>
      </div>

      {/* Start of Dashboard: All Clients + Inline Daily/Weekly/Monthly Task List & Kanban */}
      <ClientsCommandSection
        clients={data.clients}
        canCreateClient={role === "ceo" || role === "manager"}
      />

      {/* Live KPI Stats Grid */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Total Tasks"
          value={data.stats.totalTasks}
          change={{
            value: `${data.stats.completionRate}% done`,
            isPositive: data.stats.completionRate >= 50,
          }}
          icon={FaChartColumn}
          iconBg="bg-blue-100"
        />
        <MetricCard
          title="Completed / Approved"
          value={data.stats.completedTasks}
          change={{
            value: `${data.stats.inReviewTasks} in review`,
            isPositive: true,
          }}
          icon={FaCircleCheck}
          iconBg="bg-emerald-100"
        />
        <MetricCard
          title="Pending & Active"
          value={data.stats.pendingTasks}
          change={{
            value: `${data.stats.overdueTasks} overdue`,
            isPositive: data.stats.overdueTasks === 0,
          }}
          icon={
            data.stats.overdueTasks > 0
              ? FaTriangleExclamation
              : FaHourglassHalf
          }
          iconBg={
            data.stats.overdueTasks > 0 ? "bg-rose-100" : "bg-amber-100"
          }
        />
        <MetricCard
          title="Team Present Today"
          value={`${data.stats.presentToday} / ${data.stats.totalMembers}`}
          change={{
            value: `${data.stats.totalHoursLogged}h logged`,
            isPositive: true,
          }}
          icon={FaUserCheck}
          iconBg="bg-indigo-100"
        />
      </div>

      {/* Secondary Quick Stats Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href="/clients"
          className="group fx-tracing-outline flex items-center justify-between rounded-2xl border border-[var(--border)] bg-white p-4 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <span className="fx-square-fill rounded-xl bg-[var(--fx-accent-soft)] p-3 text-[var(--fx-accent)]">
              <FaBriefcase className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Active Clients
              </p>
              <p className="text-2xl font-bold text-slate-900">
                {data.stats.activeClients}
              </p>
            </div>
          </div>
          <ArrowRelay iconClassName="text-[var(--fx-accent)]" />
        </Link>

        <Link
          href="/projects"
          className="group fx-tracing-outline flex items-center justify-between rounded-2xl border border-[var(--border)] bg-white p-4 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <span className="fx-square-fill rounded-xl bg-violet-100 p-3 text-violet-600">
              <FaBolt className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Active Projects
              </p>
              <p className="text-2xl font-bold text-slate-900">
                {data.stats.activeProjects}
              </p>
            </div>
          </div>
          <ArrowRelay iconClassName="text-[var(--fx-accent)]" />
        </Link>

        <Link
          href="/reports"
          className="group fx-tracing-outline flex items-center justify-between rounded-2xl border border-[var(--border)] bg-white p-4 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <span className="fx-square-fill rounded-xl bg-emerald-100 p-3 text-emerald-600">
              <FaClock className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total Hours ({period})
              </p>
              <p className="text-2xl font-bold text-slate-900">
                {data.stats.totalHoursLogged}h
              </p>
            </div>
          </div>
          <ArrowRelay iconClassName="text-[var(--fx-accent)]" />
        </Link>
      </div>

      {/* Clean Plain 2D Charts Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        <SimpleBarChart
          data={data.trendData}
          title={`Tasks Overview (${
            period === "week"
              ? "Weekly"
              : period === "month"
                ? "Monthly"
                : period === "quarter"
                  ? "Quarterly"
                  : "All Time"
          })`}
          subtitle="Created vs completed tasks"
        />
        <SimplePieChart
          data={data.taskStageData}
          title="Task Status Breakdown"
          subtitle="Real-time pie chart of all tasks"
        />
      </div>

      <SimpleMemberBarChart members={data.memberReports} />

      {/* Real-Time Member-by-Member Report Table */}
      <section className="fx-tracing-outline rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="fx-square-fill rounded-xl bg-[var(--fx-accent-soft)] p-3 text-[var(--fx-accent)]">
              <FaUsers className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Member Task Reports (
                {period === "week"
                  ? "Weekly"
                  : period === "month"
                    ? "Monthly"
                    : period === "quarter"
                      ? "Quarterly"
                      : "All Time"}
                )
              </h2>
              <p className="text-xs text-slate-500">
                Live breakdown of every member&apos;s tasks, hours &amp; today&apos;s
                attendance
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <FaMagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Search member or role..."
                className="w-56 rounded-full border border-[var(--border)] bg-slate-50 py-2 pl-9 pr-4 text-sm focus:border-[var(--fx-accent)] focus:bg-white focus:outline-none"
              />
            </div>
            <DirectionFillLink
              href="/reports"
              className="group inline-flex items-center gap-1.5 rounded-full border border-[var(--fx-accent)] bg-white px-4 py-2 text-xs font-bold text-[var(--fx-accent)]"
            >
              <LetterRoll text="Full Reports" />
              <ArrowRelay iconClassName="h-3 w-3" />
            </DirectionFillLink>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="pb-3 pr-4">Member</th>
                <th className="pb-3 px-3">Today</th>
                <th className="pb-3 px-3 text-center">Assigned</th>
                <th className="pb-3 px-3 text-center">Completed</th>
                <th className="pb-3 px-3 text-center">Active</th>
                <th className="pb-3 px-3 text-center">Review</th>
                <th className="pb-3 px-3 text-center">Overdue</th>
                <th className="pb-3 px-3 text-center">Hours</th>
                <th className="pb-3 pl-3">Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredMembers.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    No members match your filter.
                  </td>
                </tr>
              ) : (
                filteredMembers.map((m) => (
                  <tr
                    key={m.id}
                    className="transition-colors hover:bg-slate-50/80"
                  >
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-3">
                        {m.image ? (
                          <img
                            src={m.image}
                            alt={m.name}
                            className="h-9 w-9 rounded-full object-cover ring-2 ring-slate-100"
                          />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--fx-accent-soft)] text-sm font-bold text-[var(--fx-accent)]">
                            {m.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="font-semibold text-slate-900">
                            {m.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {m.jobTitle ?? m.role.replace("_", " ")}
                            {m.teamName ? ` • ${m.teamName}` : ""}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      {m.attendanceToday === "PRESENT" ? (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          Present
                        </span>
                      ) : m.attendanceToday === "LATE" ? (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                          Late
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                          Offline
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center font-semibold text-slate-800">
                      {m.assigned}
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-emerald-600">
                      {m.completed}
                    </td>
                    <td className="py-3 px-3 text-center font-semibold text-blue-600">
                      {m.inProgress}
                    </td>
                    <td className="py-3 px-3 text-center font-semibold text-amber-600">
                      {m.inReview}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={cn(
                          "font-bold",
                          m.overdue > 0 ? "text-rose-600" : "text-slate-400",
                        )}
                      >
                        {m.overdue}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center font-medium text-slate-700">
                      {m.hoursLogged}h
                    </td>
                    <td className="py-3 pl-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-2.5 w-24 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-[var(--fx-accent)] transition-all duration-500"
                            style={{ width: `${m.completionPct}%` }}
                          />
                        </div>
                        <span className="w-9 text-right text-xs font-bold text-slate-700">
                          {m.completionPct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Live Activity Feed + Recent Tasks */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Live Activity Stream */}
        <section className="fx-tracing-outline rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="fx-square-fill rounded-xl bg-amber-100 p-2.5 text-amber-600">
                <FaBolt className="h-4 w-4" />
              </span>
              <h2 className="text-lg font-bold text-slate-900">
                Live CRM Activity
              </h2>
            </div>
            <Link
              href="/audit-log"
              className="group inline-flex items-center gap-1.5 text-xs font-bold text-[var(--fx-accent)]"
            >
              <LetterRoll text="Audit Log" />
              <ArrowRelay iconClassName="h-3 w-3" />
            </Link>
          </div>

          {data.recentActivity.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No recent activity yet.
            </p>
          ) : (
            <ul className="max-h-[400px] space-y-2.5 overflow-y-auto pr-1 scrollbar-thin">
              {data.recentActivity.map((item) => (
                <li key={item.id}>
                  <Link
                    href={item.link}
                    className="group flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition-all hover:border-[var(--fx-accent)] hover:bg-white"
                  >
                    {item.actorImage ? (
                      <img
                        src={item.actorImage}
                        alt={item.actorName}
                        className="mt-0.5 h-8 w-8 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--fx-accent-soft)] text-xs font-bold text-[var(--fx-accent)]">
                        {item.actorName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-slate-900">
                          {item.actorName}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                            item.category === "task"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-slate-200 text-slate-700",
                          )}
                        >
                          {item.action}
                        </span>
                      </div>
                      <p className="truncate text-xs text-slate-600">
                        {item.summary}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] font-medium text-slate-400">
                      {timeAgo(item.createdAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Tasks */}
        <section className="fx-tracing-outline rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">
              Latest Tasks ({data.recentTasks.length})
            </h2>
            <Link
              href="/tasks"
              className="group inline-flex items-center gap-1.5 text-xs font-bold text-[var(--fx-accent)]"
            >
              <LetterRoll text="All Tasks" />
              <ArrowRelay iconClassName="h-3 w-3" />
            </Link>
          </div>

          {data.recentTasks.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No tasks in this period yet.
            </p>
          ) : (
            <ul className="max-h-[400px] space-y-2.5 overflow-y-auto pr-1 scrollbar-thin">
              {data.recentTasks.map((t) => (
                <li key={t.id}>
                  <Link
                    href={`/tasks/${t.id}`}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition-all hover:border-[var(--fx-accent)] hover:bg-white"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-[var(--fx-accent)]">
                        {t.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {t.assigneeName}
                        {t.clientName ? ` • ${t.clientName}` : ""}
                        {t.dueAt
                          ? ` • Due ${new Date(t.dueAt).toLocaleDateString()}`
                          : ""}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold",
                        STATUS_STYLE[t.status] ?? "bg-slate-100 text-slate-600",
                      )}
                    >
                      {t.status.replace("_", " ")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
