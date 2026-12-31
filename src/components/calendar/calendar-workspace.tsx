"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  FaCalendarDays,
  FaChevronLeft,
  FaChevronRight,
  FaFilter,
  FaFilm,
  FaListCheck,
  FaLock,
  FaPen,
  FaUser,
  FaUsers,
  FaVideo,
  FaXmark,
} from "react-icons/fa6";
import { getMonthCalendarDays } from "@/lib/task-views";

export type CalendarEventItem = {
  id: string;
  kind: "task" | "social" | "meeting";
  title: string;
  date: string; // YYYY-MM-DD
  dueAtIso: string; // full ISO for editing
  status: string;
  priority?: string;
  clientName: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  href: string;
};

type UserOption = { id: string; name: string; role: string };

function getWeekDays(anchorDate: Date): Date[] {
  const dow = anchorDate.getUTCDay(); // 0=Sun..6=Sat
  const mondayOffset = (dow + 6) % 7;
  const start = new Date(anchorDate);
  start.setUTCDate(start.getUTCDate() - mondayOffset);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    return d;
  });
}

const KIND_STYLE: Record<
  CalendarEventItem["kind"],
  {
    badge: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  task: {
    badge: "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100",
    label: "Task",
    icon: FaListCheck,
  },
  social: {
    badge: "bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100",
    label: "Social",
    icon: FaFilm,
  },
  meeting: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
    label: "Meeting",
    icon: FaVideo,
  },
};

export function CalendarWorkspace({
  initialEvents,
  users,
  currentUserId,
  canEditAndAssign,
  rescheduleAction,
  updateTaskAction,
}: {
  initialEvents: CalendarEventItem[];
  users: UserOption[];
  currentUserId: string;
  canEditAndAssign: boolean;
  rescheduleAction: (input: {
    taskId: string;
    targetDateIso: string;
  }) => Promise<void>;
  updateTaskAction: (formData: FormData) => Promise<void>;
}) {
  const [events, setEvents] = useState<CalendarEventItem[]>(initialEvents);
  // Take over fresh server data after a live refresh.
  const [seenEvents, setSeenEvents] = useState(initialEvents);
  if (seenEvents !== initialEvents) {
    setSeenEvents(initialEvents);
    setEvents(initialEvents);
  }
  const [scope, setScope] = useState<"personal" | "team">("team");
  const [view, setView] = useState<"day" | "week" | "month">("month");
  const [kindFilter, setKindFilter] = useState<"all" | "task" | "social" | "meeting">("all");
  const [employeeFilter, setEmployeeFilter] = useState<string>("ALL");
  const [anchor, setAnchor] = useState<Date>(() => {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  });
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<CalendarEventItem | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const todayIso = new Date().toISOString().slice(0, 10);

  const visibleEvents = useMemo(() => {
    return events.filter((ev) => {
      if (kindFilter !== "all" && ev.kind !== kindFilter) return false;
      if (scope === "personal") {
        if (ev.assigneeId !== currentUserId) return false;
      } else if (employeeFilter !== "ALL") {
        if (ev.assigneeId !== employeeFilter) return false;
      }
      return true;
    });
  }, [events, kindFilter, scope, employeeFilter, currentUserId]);

  const monthDays = useMemo(
    () => getMonthCalendarDays(anchor.getUTCFullYear(), anchor.getUTCMonth()),
    [anchor],
  );
  const weekDays = useMemo(() => getWeekDays(anchor), [anchor]);
  const anchorIso = anchor.toISOString().slice(0, 10);

  const headerLabel = useMemo(() => {
    if (view === "day") {
      return anchor.toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      });
    }
    if (view === "week") {
      const start = weekDays[0].toISOString().slice(5, 10);
      const end = weekDays[6].toISOString().slice(5, 10);
      return `${start} to ${end}`;
    }
    return anchor.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  }, [anchor, view, weekDays]);

  function stepDate(direction: -1 | 1) {
    const next = new Date(anchor);
    if (view === "day") next.setUTCDate(next.getUTCDate() + direction);
    else if (view === "week") next.setUTCDate(next.getUTCDate() + direction * 7);
    else next.setUTCMonth(next.getUTCMonth() + direction);
    setAnchor(next);
  }

  function handleDropOnDate(targetDateIso: string) {
    if (!draggingId) return;
    const ev = events.find((e) => e.id === draggingId);
    setDraggingId(null);
    if (!ev || ev.kind === "meeting" || ev.status === "LOCKED" || ev.date === targetDateIso) {
      return;
    }

    const prevDate = ev.date;
    setEvents((prev) =>
      prev.map((item) =>
        item.id === ev.id
          ? {
              ...item,
              date: targetDateIso,
              dueAtIso: `${targetDateIso}T${item.dueAtIso.slice(11, 16) || "12:00"}`,
            }
          : item,
      ),
    );
    setFeedback(null);

    startTransition(async () => {
      try {
        await rescheduleAction({ taskId: ev.id, targetDateIso });
        setFeedback(`Moved "${ev.title}" to ${targetDateIso}`);
      } catch {
        setEvents((prev) =>
          prev.map((item) =>
            item.id === ev.id ? { ...item, date: prevDate } : item,
          ),
        );
        setFeedback("Could not reschedule this task.");
      }
    });
  }

  function renderEventChip(ev: CalendarEventItem) {
    const meta = KIND_STYLE[ev.kind];
    const Icon = meta.icon;
    const draggable = ev.kind !== "meeting" && ev.status !== "LOCKED";

    return (
      <div
        key={`${ev.kind}-${ev.id}`}
        draggable={draggable}
        onDragStart={() => {
          if (draggable) setDraggingId(ev.id);
        }}
        onDragEnd={() => setDraggingId(null)}
        className={`group flex items-start justify-between gap-1 rounded-lg border px-2 py-1 text-xs transition-all ${meta.badge} ${
          draggable ? "cursor-grab active:cursor-grabbing" : ""
        }`}
      >
        <Link href={ev.href} className="min-w-0 flex-1">
          <div className="flex items-center gap-1 font-semibold">
            {ev.status === "LOCKED" ? (
              <FaLock className="h-2.5 w-2.5 shrink-0 text-red-600" />
            ) : (
              <Icon className="h-2.5 w-2.5 shrink-0" />
            )}
            <span className="truncate">{ev.title}</span>
          </div>
          {(ev.clientName || ev.assigneeName) && (
            <div className="truncate text-[10px] opacity-80">
              {[ev.clientName, ev.assigneeName].filter(Boolean).join(" · ")}
            </div>
          )}
        </Link>
        {canEditAndAssign && ev.kind !== "meeting" && (
          <button
            type="button"
            aria-label={`Edit ${ev.title}`}
            onClick={(e) => {
              e.stopPropagation();
              setEditing(ev);
            }}
            className="shrink-0 rounded p-0.5 opacity-60 hover:bg-white/60 hover:opacity-100"
          >
            <FaPen className="h-2.5 w-2.5" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold text-slate-900 dark:text-white">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md">
              <FaCalendarDays className="h-5 w-5" />
            </span>
            Calendars
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Personal &amp; combined team schedule — drag tasks to reschedule
          </p>
        </div>

        {/* Scope Switch */}
        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setScope("personal")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              scope === "personal"
                ? "bg-blue-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <FaUser className="h-3 w-3" />
            My Calendar
          </button>
          <button
            type="button"
            onClick={() => setScope("team")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              scope === "team"
                ? "bg-blue-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <FaUsers className="h-3 w-3" />
            Team Calendar
          </button>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => stepDate(-1)}
            aria-label="Previous"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100"
          >
            <FaChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[160px] text-center text-sm font-bold text-slate-900">
            {headerLabel}
          </span>
          <button
            type="button"
            onClick={() => stepDate(1)}
            aria-label="Next"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100"
          >
            <FaChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setAnchor(
                new Date(
                  Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
                ),
              );
            }}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100"
          >
            Today
          </button>
        </div>

        {/* View Mode + Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(["day", "week", "month"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setView(m)}
                className={`rounded-md px-3 py-1 text-xs font-bold capitalize ${
                  view === m
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <FaFilter className="h-3.5 w-3.5 text-slate-400" />
          <select
            value={kindFilter}
            onChange={(e) =>
              setKindFilter(e.target.value as "all" | "task" | "social" | "meeting")
            }
            aria-label="Filter calendar by type"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
          >
            <option value="all">All Types</option>
            <option value="task">Tasks</option>
            <option value="social">Social Content</option>
            <option value="meeting">Meetings</option>
          </select>

          {scope === "team" && (
            <select
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
              aria-label="Filter by employee"
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
            >
              <option value="ALL">All Employees</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700">
          {isPending ? "Saving..." : feedback}
        </div>
      )}

      {/* DAY VIEW */}
      {view === "day" && (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={() => handleDropOnDate(anchorIso)}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="mb-4 text-sm font-bold text-slate-700">
            Schedule for {anchorIso}
          </h2>
          <div className="space-y-2">
            {visibleEvents.filter((ev) => ev.date === anchorIso).length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-400">
                No tasks, posts, or meetings on this day.
              </p>
            ) : (
              visibleEvents
                .filter((ev) => ev.date === anchorIso)
                .map((ev) => renderEventChip(ev))
            )}
          </div>
        </div>
      )}

      {/* WEEK VIEW */}
      {view === "week" && (
        <div className="grid gap-3 md:grid-cols-7">
          {weekDays.map((d) => {
            const iso = d.toISOString().slice(0, 10);
            const isToday = iso === todayIso;
            const dayEvents = visibleEvents.filter((ev) => ev.date === iso);
            return (
              <div
                key={iso}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropOnDate(iso)}
                className={`min-h-[260px] rounded-2xl border bg-white p-3 shadow-sm ${
                  isToday ? "border-blue-500 ring-1 ring-blue-500" : "border-slate-200"
                }`}
              >
                <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs font-bold text-slate-600">
                    {d.toLocaleDateString("en-US", {
                      weekday: "short",
                      timeZone: "UTC",
                    })}
                  </span>
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                      isToday ? "bg-blue-600 text-white" : "text-slate-800"
                    }`}
                  >
                    {d.getUTCDate()}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {dayEvents.map((ev) => renderEventChip(ev))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MONTH VIEW */}
      {view === "month" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
              <div
                key={day}
                className="px-2 py-2.5 text-xs font-bold uppercase text-slate-500"
              >
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
            {monthDays.map((d) => {
              const iso = d.toISOString().slice(0, 10);
              const inMonth = d.getUTCMonth() === anchor.getUTCMonth();
              const isToday = iso === todayIso;
              const dayEvents = visibleEvents.filter((ev) => ev.date === iso);
              return (
                <div
                  key={iso}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropOnDate(iso)}
                  className={`min-h-[118px] p-1.5 transition-colors ${
                    inMonth ? "bg-white" : "bg-slate-50/70"
                  } ${isToday ? "ring-2 ring-inset ring-blue-500" : ""}`}
                >
                  <div className="mb-1 flex justify-between">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                        isToday
                          ? "bg-blue-600 text-white"
                          : inMonth
                            ? "text-slate-700"
                            : "text-slate-400"
                      }`}
                    >
                      {d.getUTCDate()}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {dayEvents.map((ev) => renderEventChip(ev))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Inline Edit / Assign Task Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Edit &amp; Assign Task
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <FaXmark className="h-4 w-4" />
              </button>
            </div>
            <form
              action={async (fd) => {
                await updateTaskAction(fd);
                setEditing(null);
                setFeedback("Task updated from calendar");
              }}
              className="space-y-3"
            >
              <input type="hidden" name="taskId" value={editing.id} />
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Title
                </label>
                <input
                  name="title"
                  defaultValue={editing.title}
                  required
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Assign To
                  </label>
                  <select
                    name="assigneeId"
                    defaultValue={editing.assigneeId ?? ""}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm"
                  >
                    <option value="">Unassigned</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Priority
                  </label>
                  <select
                    name="priority"
                    defaultValue={editing.priority ?? "NORMAL"}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm"
                  >
                    <option value="LOW">Low</option>
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Due Date &amp; Time
                </label>
                <input
                  name="dueAt"
                  type="datetime-local"
                  defaultValue={editing.dueAtIso.slice(0, 16)}
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700"
                >
                  Save Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
