"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  FaArrowUpRightFromSquare,
  FaCalendarDay,
  FaChevronDown,
  FaFilm,
  FaImage,
  FaList,
  FaMagnifyingGlass,
  FaPaperclip,
  FaPlus,
  FaScissors,
  FaTableColumns,
  FaVideo,
  FaXmark,
} from "react-icons/fa6";
import type { DashboardClientTaskItem } from "@/app/api/dashboard/client-tasks/route";
import {
  filterTasksByPeriod,
  getKanbanColumn,
  getTaskProgressPct,
  KANBAN_COLUMNS,
  type TaskTimeFilter,
} from "@/lib/client-task-filters";
import { cn } from "@/lib/utils";
import type { ClientSummaryRow } from "@/server/dashboard/ceo-live";

const CLIENT_STATUS_STYLE: Record<string, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  LEAD: "bg-blue-50 text-blue-700 border-blue-200",
  PAUSED: "bg-amber-50 text-amber-700 border-amber-200",
  CLOSED: "bg-slate-100 text-slate-600 border-slate-200",
};

const TASK_STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In Progress",
  IN_REVIEW: "In Review",
  CHANGES_REQUESTED: "Changes",
  APPROVED: "Approved",
  LOCKED: "Locked",
  CANCELLED: "Cancelled",
};

const TASK_STATUS_STYLE: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-600",
  ASSIGNED: "bg-slate-100 text-slate-700",
  IN_PROGRESS: "bg-blue-50 text-blue-700",
  IN_REVIEW: "bg-amber-50 text-amber-700",
  CHANGES_REQUESTED: "bg-rose-50 text-rose-700",
  APPROVED: "bg-emerald-50 text-emerald-700",
  LOCKED: "bg-emerald-50 text-emerald-700",
  CANCELLED: "bg-slate-100 text-slate-500",
};

const PRIORITY_DOT: Record<string, string> = {
  URGENT: "bg-rose-500",
  HIGH: "bg-amber-500",
  NORMAL: "bg-blue-500",
  LOW: "bg-slate-300",
};

const MEDIA_BADGE: Record<
  string,
  { label: string; className: string; icon?: typeof FaImage }
> = {
  POST: {
    label: "Post",
    className: "bg-sky-50 text-sky-700 border-sky-200",
    icon: FaImage,
  },
  REEL: {
    label: "Reel",
    className: "bg-indigo-50 text-indigo-700 border-indigo-200",
    icon: FaFilm,
  },
  EDIT: {
    label: "Edit",
    className: "bg-amber-50 text-amber-700 border-amber-200",
    icon: FaScissors,
  },
  SHOOT: {
    label: "Shoot",
    className: "bg-rose-50 text-rose-700 border-rose-200",
    icon: FaVideo,
  },
  DEV: {
    label: "Dev",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
  OTHER: {
    label: "Task",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

function formatShortDatePkt(iso: string | null): string {
  if (!iso) return "No due date";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Karachi",
    month: "short",
    day: "numeric",
  }).format(d);
}

function isTaskOverdue(dueAt: string | null, status: string): boolean {
  if (!dueAt) return false;
  if (status === "APPROVED" || status === "LOCKED" || status === "CANCELLED") {
    return false;
  }
  return Date.parse(dueAt) < Date.now();
}

export function ClientsCommandSection({
  clients,
  canCreateClient,
}: {
  clients: ClientSummaryRow[];
  canCreateClient: boolean;
}) {
  const [clientQuery, setClientQuery] = useState("");
  const [clientStatusFilter, setClientStatusFilter] = useState<string>("ALL");
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);

  // Selected client task state
  const [tasks, setTasks] = useState<DashboardClientTaskItem[]>([]);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [tasksError, setTasksError] = useState<string | null>(null);

  // Task view & filters
  const [timeFilter, setTimeFilter] = useState<TaskTimeFilter>("daily");
  const [viewMode, setViewMode] = useState<"list" | "kanban">("list");
  const [taskQuery, setTaskQuery] = useState("");
  const [taskStatusFilter, setTaskStatusFilter] = useState("ALL");
  const [assigneeFilter, setAssigneeFilter] = useState("ALL");

  const filteredClients = useMemo(() => {
    const q = clientQuery.trim().toLowerCase();
    return clients.filter((c) => {
      if (clientStatusFilter !== "ALL" && c.status !== clientStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.company.toLowerCase().includes(q) ||
        (c.industry ?? "").toLowerCase().includes(q) ||
        (c.packageName ?? "").toLowerCase().includes(q) ||
        c.services.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [clients, clientQuery, clientStatusFilter]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) ?? null,
    [clients, selectedClientId],
  );

  const [liveTick, setLiveTick] = useState(0);
  useEffect(() => {
    const onUpdate = () => setLiveTick((tick) => tick + 1);
    window.addEventListener("crm:data-updated", onUpdate);
    return () => window.removeEventListener("crm:data-updated", onUpdate);
  }, []);

  // Fetch tasks for the selected client whenever it changes
  useEffect(() => {
    if (!selectedClientId) return;
    let active = true;
    const controller = new AbortController();

    fetch(`/api/dashboard/client-tasks?clientId=${encodeURIComponent(selectedClientId)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load client tasks.");
        return res.json() as Promise<{ tasks: DashboardClientTaskItem[] }>;
      })
      .then((json) => {
        if (!active) return;
        setTasks(json.tasks);
        setTasksError(null);
      })
      .catch((err) => {
        if (!active || err?.name === "AbortError") return;
        setTasksError(
          err instanceof Error ? err.message : "Could not load tasks.",
        );
      })
      .finally(() => {
        if (active) setIsLoadingTasks(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [selectedClientId, liveTick]);

  function handleSelectClient(clientId: string) {
    if (selectedClientId === clientId) {
      setSelectedClientId(null);
      return;
    }
    setSelectedClientId(clientId);
    setTasks([]);
    setTasksError(null);
    setIsLoadingTasks(true);
    setTaskQuery("");
    setTaskStatusFilter("ALL");
    setAssigneeFilter("ALL");
    setTimeFilter("daily");
  }

  // Period counts for instant discovery
  const periodCounts = useMemo(
    () => ({
      daily: filterTasksByPeriod(tasks, "daily").length,
      weekly: filterTasksByPeriod(tasks, "weekly").length,
      monthly: filterTasksByPeriod(tasks, "monthly").length,
      all: tasks.length,
    }),
    [tasks],
  );

  const assignees = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of tasks) {
      const key = t.assigneeId ?? "unassigned";
      if (!map.has(key)) map.set(key, t.assigneeName);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [tasks]);

  const visibleTasks = useMemo(() => {
    const byPeriod = filterTasksByPeriod(tasks, timeFilter);
    const q = taskQuery.trim().toLowerCase();
    return byPeriod.filter((t) => {
      if (taskStatusFilter !== "ALL" && t.status !== taskStatusFilter) {
        return false;
      }
      const aKey = t.assigneeId ?? "unassigned";
      if (assigneeFilter !== "ALL" && aKey !== assigneeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.assigneeName.toLowerCase().includes(q) ||
        t.type.toLowerCase().includes(q) ||
        (t.platform ?? "").toLowerCase().includes(q)
      );
    });
  }, [tasks, timeFilter, taskQuery, taskStatusFilter, assigneeFilter]);

  const visibleProgress = useMemo(() => {
    if (visibleTasks.length === 0) return { done: 0, total: 0, pct: 0 };
    const done = visibleTasks.filter(
      (t) => t.status === "APPROVED" || t.status === "LOCKED",
    ).length;
    return {
      done,
      total: visibleTasks.length,
      pct: Math.round((done / visibleTasks.length) * 100),
    };
  }, [visibleTasks]);

  return (
    <section className="space-y-4">
      {/* Header row */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            All Clients{" "}
            <span className="ml-1 text-sm font-semibold tabular-nums text-slate-400">
              {filteredClients.length}
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            Select any client to inspect daily, weekly, or monthly tasks in List or Kanban view.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <FaMagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={clientQuery}
              onChange={(e) => setClientQuery(e.target.value)}
              placeholder="Search clients..."
              className="h-9 w-48 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none sm:w-56"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
            {[
              { id: "ALL", label: "All" },
              { id: "ACTIVE", label: "Active" },
              { id: "LEAD", label: "Lead" },
              { id: "PAUSED", label: "Paused" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setClientStatusFilter(item.id)}
                className={cn(
                  "rounded-md px-2.5 py-1 transition",
                  clientStatusFilter === item.id
                    ? "bg-white font-semibold text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-800",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          {canCreateClient && (
            <Link
              href="/clients"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              <FaPlus className="h-3 w-3" />
              Clients
            </Link>
          )}
        </div>
      </div>

      {/* Clients Card Grid */}
      {filteredClients.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No clients match your filter.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredClients.map((client) => {
            const isSelected = selectedClientId === client.id;
            return (
              <button
                key={client.id}
                type="button"
                onClick={() => handleSelectClient(client.id)}
                className={cn(
                  "group flex flex-col justify-between rounded-xl border bg-white p-4 text-left transition-all",
                  isSelected
                    ? "border-slate-900 ring-2 ring-slate-900/10 shadow-sm"
                    : "border-slate-200 hover:border-slate-400 hover:shadow-xs",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-1">
                      {client.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={client.logoUrl}
                          alt={client.company}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="text-xs font-bold text-slate-700">
                          {client.company.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {client.company}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {client.packageName ??
                          client.industry ??
                          (client.services.slice(0, 2).join(" · ") || "Client")}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                      CLIENT_STATUS_STYLE[client.status] ??
                        CLIENT_STATUS_STYLE.CLOSED,
                    )}
                  >
                    {client.status}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="mt-4 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-500">
                      Progress ({client.completedTasks}/{client.totalTasks})
                    </span>
                    <span className="font-semibold tabular-nums text-slate-800">
                      {client.completionPct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        client.completionPct === 100
                          ? "bg-emerald-500"
                          : "bg-slate-900",
                      )}
                      style={{ width: `${client.completionPct}%` }}
                    />
                  </div>
                </div>

                {/* Compact KPI Footer */}
                <div className="mt-3.5 grid grid-cols-4 gap-1 border-t border-slate-100 pt-2.5 text-center">
                  <div>
                    <p className="text-xs font-bold tabular-nums text-slate-900">
                      {client.todayTasks}
                    </p>
                    <p className="text-[10px] text-slate-500">Today</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold tabular-nums text-blue-600">
                      {client.inProgressTasks}
                    </p>
                    <p className="text-[10px] text-slate-500">Active</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold tabular-nums text-amber-600">
                      {client.inReviewTasks}
                    </p>
                    <p className="text-[10px] text-slate-500">Review</p>
                  </div>
                  <div>
                    <p
                      className={cn(
                        "text-xs font-bold tabular-nums",
                        client.overdueTasks > 0
                          ? "text-rose-600"
                          : "text-slate-400",
                      )}
                    >
                      {client.overdueTasks}
                    </p>
                    <p className="text-[10px] text-slate-500">Overdue</p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Expanded Client Task Workspace */}
      {selectedClient && (
        <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm">
          {/* Workspace Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-slate-50 px-5 py-4">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-base font-bold text-slate-900">
                  {selectedClient.company}
                </h3>
                <span
                  className={cn(
                    "rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                    CLIENT_STATUS_STYLE[selectedClient.status] ??
                      CLIENT_STATUS_STYLE.CLOSED,
                  )}
                >
                  {selectedClient.status}
                </span>
                <span className="text-xs text-slate-500 tabular-nums">
                  {visibleProgress.done}/{visibleProgress.total} done ({visibleProgress.pct}%)
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="h-1.5 w-44 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                    style={{ width: `${visibleProgress.pct}%` }}
                  />
                </div>
                <span className="text-[11px] font-medium text-slate-500">
                  {selectedClient.mediaTasks} media task{selectedClient.mediaTasks === 1 ? "" : "s"} total
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/tasks/new?clientId=${selectedClient.id}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                <FaPlus className="h-3 w-3" />
                New Task
              </Link>
              <Link
                href={`/clients/${selectedClient.id}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Full Client Page
                <FaArrowUpRightFromSquare className="h-2.5 w-2.5" />
              </Link>
              <button
                type="button"
                onClick={() => setSelectedClientId(null)}
                aria-label="Close client tasks"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <FaXmark className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Filters & View Switcher Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
            {/* Time Filter Segmented Tabs */}
            <div className="inline-flex flex-wrap items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
              {(
                [
                  { id: "daily", label: "Daily", count: periodCounts.daily },
                  { id: "weekly", label: "Weekly", count: periodCounts.weekly },
                  { id: "monthly", label: "Monthly", count: periodCounts.monthly },
                  { id: "all", label: "All", count: periodCounts.all },
                ] as Array<{ id: TaskTimeFilter; label: string; count: number }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTimeFilter(tab.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition",
                    timeFilter === tab.id
                      ? "bg-white font-semibold text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900",
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none",
                      timeFilter === tab.id
                        ? "bg-slate-900 text-white"
                        : "bg-slate-200 text-slate-600",
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <FaMagnifyingGlass className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={taskQuery}
                  onChange={(e) => setTaskQuery(e.target.value)}
                  placeholder="Filter tasks..."
                  className="h-8 w-40 rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="relative">
                <select
                  value={taskStatusFilter}
                  onChange={(e) => setTaskStatusFilter(e.target.value)}
                  aria-label="Filter by status"
                  className="h-8 appearance-none rounded-lg border border-slate-200 bg-white pl-2.5 pr-7 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="ASSIGNED">Assigned</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="IN_REVIEW">In Review</option>
                  <option value="CHANGES_REQUESTED">Changes</option>
                  <option value="APPROVED">Approved</option>
                </select>
                <FaChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-2.5 w-2.5 -translate-y-1/2 text-slate-400" />
              </div>

              <div className="relative">
                <select
                  value={assigneeFilter}
                  onChange={(e) => setAssigneeFilter(e.target.value)}
                  aria-label="Filter by member"
                  className="h-8 appearance-none rounded-lg border border-slate-200 bg-white pl-2.5 pr-7 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none"
                >
                  <option value="ALL">All Members</option>
                  {assignees.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <FaChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-2.5 w-2.5 -translate-y-1/2 text-slate-400" />
              </div>

              {/* List / Kanban Switcher */}
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition",
                    viewMode === "list"
                      ? "bg-white font-semibold text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900",
                  )}
                >
                  <FaList className="h-3 w-3" />
                  List
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("kanban")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition",
                    viewMode === "kanban"
                      ? "bg-white font-semibold text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900",
                  )}
                >
                  <FaTableColumns className="h-3 w-3" />
                  Kanban
                </button>
              </div>
            </div>
          </div>

          {/* Body: Loading / Error / Empty / List / Kanban */}
          {isLoadingTasks ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading tasks for {selectedClient.company}...
            </div>
          ) : tasksError ? (
            <div className="p-8 text-center text-sm font-medium text-rose-600">
              {tasksError}
            </div>
          ) : visibleTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 p-10 text-center">
              <FaCalendarDay className="h-6 w-6 text-slate-300" />
              <p className="text-sm font-semibold text-slate-700">
                No {timeFilter === "all" ? "" : `${timeFilter} `}tasks found
              </p>
              <p className="text-xs text-slate-500">
                {timeFilter !== "all" && periodCounts.all > 0
                  ? `Switch to Monthly (${periodCounts.monthly}) or All (${periodCounts.all}) to see other tasks.`
                  : "Create a new task for this client to get started."}
              </p>
              {timeFilter !== "all" && periodCounts.all > 0 && (
                <button
                  type="button"
                  onClick={() => setTimeFilter("all")}
                  className="mt-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Show All Tasks ({periodCounts.all})
                </button>
              )}
            </div>
          ) : viewMode === "list" ? (
            /* ---------- LIST VIEW ---------- */
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5">Task</th>
                    <th className="px-3 py-2.5">Media / Type</th>
                    <th className="px-3 py-2.5">Assigned To</th>
                    <th className="px-3 py-2.5">Due (PKT)</th>
                    <th className="px-3 py-2.5">Progress</th>
                    <th className="px-5 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleTasks.map((task) => {
                    const media =
                      MEDIA_BADGE[task.type] ?? MEDIA_BADGE.OTHER;
                    const MediaIcon = media.icon;
                    const pct = getTaskProgressPct(
                      task.status,
                      task.checklistDone,
                      task.checklistTotal,
                    );
                    const overdue = isTaskOverdue(task.dueAt, task.status);

                    return (
                      <tr
                        key={task.id}
                        className="transition-colors hover:bg-slate-50"
                      >
                        <td className="px-5 py-3">
                          <Link
                            href={`/tasks/${task.id}`}
                            className="group flex items-start gap-2.5"
                          >
                            <span
                              className={cn(
                                "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                                PRIORITY_DOT[task.priority] ?? "bg-slate-300",
                              )}
                              title={`Priority: ${task.priority}`}
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 group-hover:underline">
                                {task.title}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                                {task.platform && <span>{task.platform}</span>}
                                {task.reviewerName && (
                                  <span>Reviewer: {task.reviewerName}</span>
                                )}
                                {task.revisionCount > 0 && (
                                  <span className="text-amber-700">
                                    Rev {task.revisionCount}
                                  </span>
                                )}
                              </div>
                            </div>
                          </Link>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold",
                                media.className,
                              )}
                            >
                              {MediaIcon && <MediaIcon className="h-2.5 w-2.5" />}
                              {media.label}
                            </span>
                            {(task.mediaCount > 0 || task.hasSubmission) && (
                              <span
                                title="Media / attached files"
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-600"
                              >
                                <FaPaperclip className="h-2.5 w-2.5" />
                                {task.mediaCount + (task.hasSubmission ? 1 : 0)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            {task.assigneeImage ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={task.assigneeImage}
                                alt={task.assigneeName}
                                className="h-6 w-6 rounded-full object-cover"
                              />
                            ) : (
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700">
                                {task.assigneeName.slice(0, 1).toUpperCase()}
                              </span>
                            )}
                            <span className="text-xs font-medium text-slate-800">
                              {task.assigneeName}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={cn(
                              "text-xs tabular-nums",
                              overdue
                                ? "font-semibold text-rose-600"
                                : "text-slate-600",
                            )}
                          >
                            {formatShortDatePkt(task.dueAt)}
                            {overdue ? " · Late" : ""}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={cn(
                                  "h-full rounded-full",
                                  pct === 100
                                    ? "bg-emerald-500"
                                    : "bg-slate-900",
                                )}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-semibold tabular-nums text-slate-600">
                              {task.checklistTotal > 0
                                ? `${task.checklistDone}/${task.checklistTotal}`
                                : `${pct}%`}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                              TASK_STATUS_STYLE[task.status] ??
                                "bg-slate-100 text-slate-600",
                            )}
                          >
                            {TASK_STATUS_LABEL[task.status] ?? task.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            /* ---------- KANBAN VIEW ---------- */
            <div className="overflow-x-auto bg-slate-50/70 p-4">
              <div className="grid min-w-[960px] grid-cols-5 gap-3">
                {KANBAN_COLUMNS.map((col) => {
                  const colTasks = visibleTasks.filter(
                    (t) => getKanbanColumn(t.status) === col.key,
                  );
                  return (
                    <div
                      key={col.key}
                      className="flex flex-col rounded-xl border border-slate-200 bg-slate-100/70 p-2.5"
                    >
                      <div className="mb-2.5 flex items-center justify-between px-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn("h-2 w-2 rounded-full", col.dotClass)}
                          />
                          <span className="text-xs font-bold text-slate-700">
                            {col.label}
                          </span>
                        </div>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold tabular-nums text-slate-600">
                          {colTasks.length}
                        </span>
                      </div>

                      <div className="space-y-2">
                        {colTasks.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-slate-200 bg-white/50 py-6 text-center text-[11px] text-slate-400">
                            Empty
                          </div>
                        ) : (
                          colTasks.map((task) => {
                            const media =
                              MEDIA_BADGE[task.type] ?? MEDIA_BADGE.OTHER;
                            const MediaIcon = media.icon;
                            const pct = getTaskProgressPct(
                              task.status,
                              task.checklistDone,
                              task.checklistTotal,
                            );
                            const overdue = isTaskOverdue(
                              task.dueAt,
                              task.status,
                            );

                            return (
                              <Link
                                key={task.id}
                                href={`/tasks/${task.id}`}
                                className="block rounded-lg border border-slate-200 bg-white p-3 transition hover:border-slate-400 hover:shadow-xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={cn(
                                      "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold",
                                      media.className,
                                    )}
                                  >
                                    {MediaIcon && (
                                      <MediaIcon className="h-2.5 w-2.5" />
                                    )}
                                    {media.label}
                                  </span>
                                  <span
                                    className={cn(
                                      "h-2 w-2 rounded-full",
                                      PRIORITY_DOT[task.priority] ??
                                        "bg-slate-300",
                                    )}
                                    title={`Priority: ${task.priority}`}
                                  />
                                </div>

                                <p className="mt-2 line-clamp-2 text-xs font-semibold leading-snug text-slate-900">
                                  {task.title}
                                </p>

                                {/* Mini progress bar */}
                                <div className="mt-2.5 flex items-center gap-1.5">
                                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-100">
                                    <div
                                      className={cn(
                                        "h-full rounded-full",
                                        pct === 100
                                          ? "bg-emerald-500"
                                          : "bg-slate-800",
                                      )}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <span className="text-[10px] font-semibold tabular-nums text-slate-500">
                                    {task.checklistTotal > 0
                                      ? `${task.checklistDone}/${task.checklistTotal}`
                                      : `${pct}%`}
                                  </span>
                                </div>

                                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[10px] text-slate-500">
                                  <div className="flex min-w-0 items-center gap-1.5">
                                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[9px] font-bold text-slate-700">
                                      {task.assigneeName
                                        .slice(0, 1)
                                        .toUpperCase()}
                                    </span>
                                    <span className="truncate font-medium text-slate-700">
                                      {task.assigneeName.split(" ")[0]}
                                    </span>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1.5">
                                    {(task.mediaCount > 0 ||
                                      task.hasSubmission) && (
                                      <span className="inline-flex items-center gap-0.5 tabular-nums text-slate-500">
                                        <FaPaperclip className="h-2.5 w-2.5" />
                                        {task.mediaCount +
                                          (task.hasSubmission ? 1 : 0)}
                                      </span>
                                    )}
                                    <span
                                      className={cn(
                                        "tabular-nums",
                                        overdue && "font-semibold text-rose-600",
                                      )}
                                    >
                                      {formatShortDatePkt(task.dueAt)}
                                    </span>
                                  </div>
                                </div>
                              </Link>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
