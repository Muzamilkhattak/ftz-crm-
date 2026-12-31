export type TaskTimeFilter = "daily" | "weekly" | "monthly" | "all";

export type KanbanColumnKey =
  | "todo"
  | "in_progress"
  | "in_review"
  | "changes"
  | "done";

export interface FilterableClientTask {
  id: string;
  status: string;
  dueAt: string | null;
  createdAt: string;
}

const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;

function toPktDate(date: Date): Date {
  return new Date(date.getTime() + PKT_OFFSET_MS);
}

export function getPktDayKey(date: Date): string {
  return toPktDate(date).toISOString().slice(0, 10);
}

export function getPktWeekRange(now: Date): { start: string; end: string } {
  const pkt = toPktDate(now);
  // 0 = Sun, 1 = Mon ... 6 = Sat -> shift so Monday = 0
  const dayIndex = (pkt.getUTCDay() + 6) % 7;
  const monday = new Date(
    Date.UTC(pkt.getUTCFullYear(), pkt.getUTCMonth(), pkt.getUTCDate() - dayIndex),
  );
  const sunday = new Date(
    Date.UTC(
      monday.getUTCFullYear(),
      monday.getUTCMonth(),
      monday.getUTCDate() + 6,
    ),
  );
  return {
    start: monday.toISOString().slice(0, 10),
    end: sunday.toISOString().slice(0, 10),
  };
}

export function getPktMonthKey(date: Date): string {
  return toPktDate(date).toISOString().slice(0, 7);
}

/**
 * Filter client tasks into Daily / Weekly / Monthly / All buckets using PKT boundaries.
 * Uses `dueAt` when present, otherwise falls back to `createdAt`.
 */
export function filterTasksByPeriod<T extends FilterableClientTask>(
  tasks: T[],
  period: TaskTimeFilter,
  now: Date = new Date(),
): T[] {
  if (period === "all") return tasks;

  const todayKey = getPktDayKey(now);
  const weekRange = getPktWeekRange(now);
  const monthKey = getPktMonthKey(now);

  return tasks.filter((task) => {
    const refIso = task.dueAt ?? task.createdAt;
    const refDate = new Date(refIso);
    if (Number.isNaN(refDate.getTime())) return false;

    const taskDayKey = getPktDayKey(refDate);
    if (period === "daily") {
      return taskDayKey === todayKey;
    }
    if (period === "weekly") {
      return taskDayKey >= weekRange.start && taskDayKey <= weekRange.end;
    }
    return getPktMonthKey(refDate) === monthKey;
  });
}

export function getTaskProgressPct(
  status: string,
  checklistDone: number = 0,
  checklistTotal: number = 0,
): number {
  if (status === "APPROVED" || status === "LOCKED") return 100;
  if (status === "CANCELLED") return 0;
  if (checklistTotal > 0) {
    return Math.min(100, Math.round((checklistDone / checklistTotal) * 100));
  }
  switch (status) {
    case "IN_REVIEW":
      return 85;
    case "CHANGES_REQUESTED":
      return 60;
    case "IN_PROGRESS":
      return 50;
    case "ASSIGNED":
      return 15;
    case "DRAFT":
    default:
      return 5;
  }
}

export function getKanbanColumn(status: string): KanbanColumnKey {
  switch (status) {
    case "IN_PROGRESS":
      return "in_progress";
    case "IN_REVIEW":
      return "in_review";
    case "CHANGES_REQUESTED":
      return "changes";
    case "APPROVED":
    case "LOCKED":
      return "done";
    case "DRAFT":
    case "ASSIGNED":
    default:
      return "todo";
  }
}

export const KANBAN_COLUMNS: Array<{
  key: KanbanColumnKey;
  label: string;
  dotClass: string;
}> = [
  { key: "todo", label: "Assigned", dotClass: "bg-slate-400" },
  { key: "in_progress", label: "In Progress", dotClass: "bg-blue-500" },
  { key: "in_review", label: "In Review", dotClass: "bg-amber-500" },
  { key: "changes", label: "Changes", dotClass: "bg-rose-500" },
  { key: "done", label: "Approved", dotClass: "bg-emerald-500" },
];
