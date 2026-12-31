"use client";

import { useState } from "react";
import Link from "next/link";
import {
  DndContext,
  useDraggable,
  useDroppable,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  BOARD_COLUMNS,
  canDragTask,
  filterTasks,
  getMonthCalendarDays,
  groupTasks,
  type GroupByMode,
  type TaskStatus,
  type TaskSummary,
} from "@/lib/task-views";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type ViewMode = "list" | "board" | "calendar" | "daily";

function DraggableCard({
  task,
  onStatusChange,
}: {
  task: TaskSummary;
  onStatusChange: (id: string, nextStatus: TaskStatus) => void;
}) {
  const isLocked = task.status === "LOCKED";
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: task.id,
      disabled: isLocked,
      data: { status: task.status },
    });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...(!isLocked ? listeners : {})}
      {...(!isLocked ? attributes : {})}
      className={cn(
        "rounded-[6px] border border-[var(--border)] bg-[var(--surface)] p-3 text-sm space-y-1.5",
        isLocked ? "opacity-90 border-[var(--destructive)]" : "cursor-grab",
        isDragging && "opacity-60",
      )}
    >
      <div className="font-medium leading-snug">
        <Link href={`/tasks/${task.id}`} className="hover:underline">
          {task.title}
        </Link>
      </div>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-[var(--muted-foreground)]">{task.clientName ?? "Internal"}</span>
        <span className={cn(
          "px-2 py-0.5 rounded-full text-xs font-medium",
          task.priority === "URGENT" && "bg-red-100 text-red-800",
          task.priority === "HIGH" && "bg-orange-100 text-orange-800",
          task.priority === "NORMAL" && "bg-blue-100 text-blue-800",
          task.priority === "LOW" && "bg-gray-100 text-gray-800"
        )}>
          {task.priority}
        </span>
      </div>
      <div className="text-xs text-[var(--muted-foreground)]">
        {task.assigneeName ?? "Unassigned"}
      </div>
      <div className="flex gap-2">
        {!isLocked && (
          <select
            aria-label={`Change status for ${task.title}`}
            value={task.status}
            onChange={(e) => onStatusChange(task.id, e.target.value as TaskStatus)}
            className="flex-1 h-7 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
          >
            {BOARD_COLUMNS.filter((c) => c.status !== "LOCKED").map((col) => (
              <option key={col.status} value={col.status}>
                {col.label}
              </option>
            ))}
          </select>
        )}
        <Link href={`/tasks/${task.id}`} className={isLocked ? "w-full" : ""}>
          <Button size="sm" variant="outline" className="h-7 px-2 text-xs w-full">
            View
          </Button>
        </Link>
      </div>
    </div>
  );
}

function BoardColumn({
  status,
  label,
  tasks,
  onStatusChange,
}: {
  status: TaskStatus;
  label: string;
  tasks: TaskSummary[];
  onStatusChange: (id: string, nextStatus: TaskStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: status,
    disabled: status === "LOCKED",
  });

  const getColumnColor = (status: TaskStatus) => {
    switch (status) {
      case "DRAFT":
        return "bg-slate-50 border-slate-200";
      case "ASSIGNED":
        return "bg-blue-50 border-blue-200";
      case "IN_PROGRESS":
        return "bg-cyan-50 border-cyan-200";
      case "IN_REVIEW":
        return "bg-purple-50 border-purple-200";
      case "CHANGES_REQUESTED":
        return "bg-orange-50 border-orange-200";
      case "APPROVED":
        return "bg-green-50 border-green-200";
      case "LOCKED":
        return "bg-red-50 border-red-200";
      case "CANCELLED":
        return "bg-gray-50 border-gray-200";
      default:
        return "bg-[var(--surface-muted)]";
    }
  };

  const getHeaderColor = (status: TaskStatus) => {
    switch (status) {
      case "DRAFT":
        return "text-slate-700";
      case "ASSIGNED":
        return "text-blue-700";
      case "IN_PROGRESS":
        return "text-cyan-700";
      case "IN_REVIEW":
        return "text-purple-700";
      case "CHANGES_REQUESTED":
        return "text-orange-700";
      case "APPROVED":
        return "text-green-700";
      case "LOCKED":
        return "text-red-700";
      case "CANCELLED":
        return "text-gray-700";
      default:
        return "";
    }
  };

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex min-w-[240px] flex-1 flex-col rounded-[8px] border p-2.5",
        getColumnColor(status),
        isOver && status !== "LOCKED" && "ring-2 ring-[var(--ring)]",
      )}
    >
      <div className={cn(
        "mb-2 flex items-center justify-between px-1 text-xs font-semibold",
        getHeaderColor(status)
      )}>
        <span>{label}</span>
        <span className="tabular-nums">
          {tasks.length}
        </span>
      </div>
      <div className="space-y-2">
        {tasks.map((task) => (
          <DraggableCard
            key={task.id}
            task={task}
            onStatusChange={onStatusChange}
          />
        ))}
      </div>
    </div>
  );
}

export function TasksView({
  initialTasks,
  initialView = "list",
}: {
  initialTasks: TaskSummary[];
  initialView?: ViewMode;
}) {
  const [tasks, setTasks] = useState<TaskSummary[]>(initialTasks);
  // Take over fresh server data after a live refresh.
  const [seenTasks, setSeenTasks] = useState(initialTasks);
  if (seenTasks !== initialTasks) {
    setSeenTasks(initialTasks);
    setTasks(initialTasks);
  }
  const [view, setView] = useState<ViewMode>(initialView);
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "ALL">("ALL");
  const [groupBy, setGroupBy] = useState<GroupByMode>("none");
  const [dailyDate, setDailyDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const filtered = filterTasks(tasks, { status: statusFilter, search });
  const grouped = groupTasks(filtered, groupBy);
  const dailyTasks = filtered.filter(
    (t) => t.dueAt && t.dueAt.slice(0, 10) === dailyDate,
  );
  const dailyGrouped = groupTasks(
    dailyTasks,
    groupBy === "none" ? "project" : groupBy,
  );

  function handleMove(taskId: string, nextStatus: TaskStatus) {
    const current = tasks.find((t) => t.id === taskId);
    if (!current) return;
    if (!canDragTask(current.status, nextStatus)) {
      setError("Cards cannot be dragged into or out of Locked.");
      return;
    }
    setError(null);
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)),
    );
  }

  function handleDragEnd(event: DragEndEvent) {
    if (!event.over) return;
    handleMove(String(event.active.id), event.over.id as TaskStatus);
  }

  const now = new Date();
  const calendarDays = getMonthCalendarDays(
    now.getUTCFullYear(),
    now.getUTCMonth(),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold">Tasks</h1>
        <div className="flex flex-wrap items-center gap-2">
          {(["list", "daily", "board", "calendar"] as const).map((mode) => (
            <Button
              key={mode}
              type="button"
              size="sm"
              variant={view === mode ? "default" : "outline"}
              onClick={() => setView(mode)}
            >
              {mode === "list"
                ? "List"
                : mode === "daily"
                  ? "Daily"
                  : mode === "board"
                    ? "Board"
                    : "Calendar"}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label="Filter tasks"
          placeholder="Filter by title, client, assignee..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-9 w-64 rounded-[6px] border border-[var(--input)] bg-[var(--surface)] px-3 text-sm"
        />
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TaskStatus | "ALL")}
          className="h-9 rounded-[6px] border border-[var(--input)] bg-[var(--surface)] px-3 text-sm"
        >
          <option value="ALL">All statuses</option>
          {BOARD_COLUMNS.map((c) => (
            <option key={c.status} value={c.status}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Group tasks by"
          value={groupBy}
          onChange={(e) => setGroupBy(e.target.value as GroupByMode)}
          className="h-9 rounded-[6px] border border-[var(--input)] bg-[var(--surface)] px-3 text-sm"
        >
          <option value="none">Group: None</option>
          <option value="client">Group: Client</option>
          <option value="project">Group: Project</option>
          <option value="group">Group: Group</option>
        </select>
      </div>

      {error && (
        <p role="alert" className="text-sm text-[var(--destructive)]">
          {error}
        </p>
      )}

      {view === "list" && (
        <div className="space-y-4">
          {grouped.map((g) => (
            <div
              key={g.key}
              className="overflow-x-auto rounded-[8px] border border-[var(--border)] bg-[var(--surface)]"
            >
              {groupBy !== "none" && (
                <div className="flex items-center justify-between border-b border-[var(--border)] bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700">
                  <span>{g.label}</span>
                  <span className="rounded-full bg-slate-200 px-2 py-0.5 tabular-nums">
                    {g.tasks.length}
                  </span>
                </div>
              )}
              <table className="w-full text-left text-sm">
                <thead className="bg-[var(--surface-muted)] text-xs font-medium text-[var(--muted-foreground)]">
                  <tr className="h-10 border-b border-[var(--border)]">
                    <th className="px-3">Title &amp; client</th>
                    <th className="px-3">Project / Group</th>
                    <th className="px-3">Assignee</th>
                    <th className="px-3">Due</th>
                    <th className="px-3">Priority</th>
                    <th className="px-3">Status</th>
                    <th className="px-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {g.tasks.map((task) => (
                    <tr
                      key={task.id}
                      className="h-11 border-b border-[var(--border)] last:border-b-0 hover:bg-gray-50"
                    >
                      <td className="px-3">
                        <Link
                          href={`/tasks/${task.id}`}
                          className="font-medium hover:underline"
                        >
                          {task.title}
                        </Link>
                        {task.clientName && (
                          <span className="ml-2 text-xs text-[var(--muted-foreground)]">
                            {task.clientName}
                          </span>
                        )}
                      </td>
                      <td className="px-3 text-xs text-slate-600">
                        {[task.projectName, task.groupName]
                          .filter(Boolean)
                          .join(" / ") || "—"}
                      </td>
                      <td className="px-3">
                        {task.assigneeName ?? "Unassigned"}
                      </td>
                      <td className="px-3 tabular-nums">
                        {task.dueAt
                          ? new Date(task.dueAt).toLocaleDateString()
                          : "—"}
                      </td>
                      <td className="px-3">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                            task.priority === "URGENT" &&
                              "bg-red-100 text-red-800",
                            task.priority === "HIGH" &&
                              "bg-orange-100 text-orange-800",
                            task.priority === "NORMAL" &&
                              "bg-blue-100 text-blue-800",
                            task.priority === "LOW" &&
                              "bg-gray-100 text-gray-800",
                          )}
                        >
                          {task.priority}
                        </span>
                      </td>
                      <td className="px-3">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                            task.status === "DRAFT" &&
                              "bg-slate-100 text-slate-700",
                            task.status === "ASSIGNED" &&
                              "bg-blue-100 text-blue-700",
                            task.status === "IN_PROGRESS" &&
                              "bg-cyan-100 text-cyan-700",
                            task.status === "IN_REVIEW" &&
                              "bg-purple-100 text-purple-700",
                            task.status === "CHANGES_REQUESTED" &&
                              "bg-orange-100 text-orange-700",
                            task.status === "APPROVED" &&
                              "bg-green-100 text-green-700",
                            task.status === "LOCKED" &&
                              "bg-red-100 text-red-700",
                            task.status === "CANCELLED" &&
                              "bg-gray-100 text-gray-700",
                          )}
                        >
                          {task.status}
                        </span>
                      </td>
                      <td className="px-3 text-center">
                        <Link href={`/tasks/${task.id}`}>
                          <Button size="sm" variant="outline" className="h-8 px-3">
                            View
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {view === "daily" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Daily Tasks — {dailyDate}
              </h2>
              <p className="text-xs text-slate-500">
                {dailyTasks.length} task{dailyTasks.length === 1 ? "" : "s"} due
                across all projects and groups
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const d = new Date(`${dailyDate}T00:00:00Z`);
                  d.setUTCDate(d.getUTCDate() - 1);
                  setDailyDate(d.toISOString().slice(0, 10));
                }}
              >
                Prev Day
              </Button>
              <input
                type="date"
                value={dailyDate}
                onChange={(e) => setDailyDate(e.target.value)}
                className="h-8 rounded-[6px] border border-[var(--input)] px-2 text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setDailyDate(new Date().toISOString().slice(0, 10))}
              >
                Today
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const d = new Date(`${dailyDate}T00:00:00Z`);
                  d.setUTCDate(d.getUTCDate() + 1);
                  setDailyDate(d.toISOString().slice(0, 10));
                }}
              >
                Next Day
              </Button>
            </div>
          </div>

          {dailyTasks.length === 0 ? (
            <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-slate-500">
              No tasks due on {dailyDate}.
            </div>
          ) : (
            dailyGrouped.map((g) => (
              <div
                key={g.key}
                className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)]"
              >
                <div className="flex items-center justify-between border-b border-[var(--border)] bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700">
                  <span>{g.label}</span>
                  <span className="tabular-nums">{g.tasks.length}</span>
                </div>
                <ul className="divide-y divide-[var(--border)]">
                  {g.tasks.map((t) => (
                    <li
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/tasks/${t.id}`}
                          className="font-semibold text-slate-900 hover:text-blue-600 hover:underline"
                        >
                          {t.title}
                        </Link>
                        <div className="text-xs text-slate-500">
                          {[t.clientName, t.groupName, t.assigneeName]
                            .filter(Boolean)
                            .join(" · ") || "Internal"}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold">
                          {t.priority}
                        </span>
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700">
                          {t.status}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      )}

      {view === "board" && (
        <DndContext onDragEnd={handleDragEnd}>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {BOARD_COLUMNS.map((col) => (
              <BoardColumn
                key={col.status}
                status={col.status}
                label={col.label}
                tasks={filtered.filter((t) => t.status === col.status)}
                onStatusChange={handleMove}
              />
            ))}
          </div>
        </DndContext>
      )}

      {view === "calendar" && (
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-[8px] border border-[var(--border)] bg-[var(--border)]">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
            <div
              key={day}
              className="bg-[var(--surface-muted)] px-2 py-1.5 text-xs font-medium text-[var(--muted-foreground)]"
            >
              {day}
            </div>
          ))}
          {calendarDays.map((day) => {
            const isoDay = day.toISOString().slice(0, 10);
            const dayTasks = filtered.filter(
              (t) => t.dueAt && t.dueAt.slice(0, 10) === isoDay,
            );
            return (
              <div
                key={isoDay}
                className="min-h-24 bg-[var(--surface)] p-1.5 text-xs"
              >
                <div className="mb-1 tabular-nums text-[var(--muted-foreground)]">
                  {day.getUTCDate()}
                </div>
                <div className="space-y-1">
                  {dayTasks.map((t) => (
                    <Link
                      key={t.id}
                      href={`/tasks/${t.id}`}
                      className={cn(
                        "block truncate rounded px-1.5 py-1 hover:underline text-xs font-medium",
                        t.status === "DRAFT" && "bg-slate-100 text-slate-700",
                        t.status === "ASSIGNED" && "bg-blue-100 text-blue-700",
                        t.status === "IN_PROGRESS" && "bg-cyan-100 text-cyan-700",
                        t.status === "IN_REVIEW" && "bg-purple-100 text-purple-700",
                        t.status === "CHANGES_REQUESTED" && "bg-orange-100 text-orange-700",
                        t.status === "APPROVED" && "bg-green-100 text-green-700",
                        t.status === "LOCKED" && "bg-red-100 text-red-700",
                        t.status === "CANCELLED" && "bg-gray-100 text-gray-700"
                      )}
                      title={`${t.title} - ${t.status} - ${t.priority}`}
                    >
                      {t.title}
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
