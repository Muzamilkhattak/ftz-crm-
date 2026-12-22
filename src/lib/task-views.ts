export type TaskStatus =
  | "DRAFT"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "IN_REVIEW"
  | "CHANGES_REQUESTED"
  | "APPROVED"
  | "LOCKED"
  | "CANCELLED";

export type TaskSummary = {
  id: string;
  title: string;
  status: TaskStatus;
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  clientId: string | null;
  clientName: string | null;
  projectId?: string | null;
  projectName?: string | null;
  groupName?: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  dueAt: string | null;
};

export type TaskFilters = {
  status?: TaskStatus | "ALL";
  assigneeId?: string;
  clientId?: string;
  search?: string;
};

export const BOARD_COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: "DRAFT", label: "Draft" },
  { status: "ASSIGNED", label: "Assigned" },
  { status: "IN_PROGRESS", label: "In progress" },
  { status: "IN_REVIEW", label: "In review" },
  { status: "CHANGES_REQUESTED", label: "Changes" },
  { status: "APPROVED", label: "Approved" },
  { status: "LOCKED", label: "Locked" },
];

export function canDragTask(fromStatus: TaskStatus, toStatus: TaskStatus): boolean {
  if (fromStatus === "LOCKED" || toStatus === "LOCKED") {
    return false;
  }
  if (fromStatus === toStatus) {
    return false;
  }
  return true;
}

export function filterTasks(
  tasks: TaskSummary[],
  filters: TaskFilters,
): TaskSummary[] {
  const query = filters.search?.trim().toLowerCase() ?? "";

  return tasks.filter((task) => {
    if (filters.status && filters.status !== "ALL" && task.status !== filters.status) {
      return false;
    }
    if (filters.assigneeId && task.assigneeId !== filters.assigneeId) {
      return false;
    }
    if (filters.clientId && task.clientId !== filters.clientId) {
      return false;
    }
    if (query) {
      const hay = `${task.title} ${task.clientName ?? ""} ${task.assigneeName ?? ""}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
}

export function getMonthCalendarDays(year: number, monthZeroIndexed: number): Date[] {
  const firstOfMonth = new Date(Date.UTC(year, monthZeroIndexed, 1));
  const dayOfWeek = firstOfMonth.getUTCDay(); // 0=Sun..6=Sat
  const mondayOffset = (dayOfWeek + 6) % 7; // 0=Mon..6=Sun

  const start = new Date(firstOfMonth);
  start.setUTCDate(start.getUTCDate() - mondayOffset);

  const days: Date[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    days.push(d);
  }
  return days;
}

export type GroupByMode = "none" | "client" | "project" | "group";

export function groupTasks(
  tasks: TaskSummary[],
  mode: GroupByMode,
): { key: string; label: string; tasks: TaskSummary[] }[] {
  if (mode === "none") {
    return [{ key: "all", label: "All Tasks", tasks }];
  }

  const map = new Map<string, { label: string; tasks: TaskSummary[] }>();
  for (const t of tasks) {
    let key = "unassigned";
    let label = "Unassigned";
    if (mode === "client") {
      key = t.clientId ?? "__internal";
      label = t.clientName ?? "Internal / No Client";
    } else if (mode === "project") {
      key = t.projectId ?? "__no_project";
      label = t.projectName ?? "No Project";
    } else if (mode === "group") {
      const g = t.groupName?.trim();
      key = g ? g.toLowerCase() : "__ungrouped";
      label = g || "General";
    }
    const existing = map.get(key);
    if (existing) {
      existing.tasks.push(t);
    } else {
      map.set(key, { label, tasks: [t] });
    }
  }

  return Array.from(map.entries())
    .map(([key, value]) => ({ key, ...value }))
    .sort((a, b) => a.label.localeCompare(b.label));
}
