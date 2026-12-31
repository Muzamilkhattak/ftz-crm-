import { describe, expect, it } from "vitest";
import {
  filterTasksByPeriod,
  getKanbanColumn,
  getTaskProgressPct,
} from "./client-task-filters";

// Wednesday 2026-12-30 12:00 PKT (07:00 UTC)
const NOW = new Date("2026-12-30T07:00:00.000Z");

const SAMPLE_TASKS = [
  {
    id: "today-due",
    status: "IN_PROGRESS",
    dueAt: "2026-12-30T15:00:00.000Z", // 20:00 PKT today
    createdAt: "2026-12-20T05:00:00.000Z",
  },
  {
    id: "this-week",
    status: "ASSIGNED",
    dueAt: "2027-01-01T10:00:00.000Z", // Friday in same Mon-Sun week
    createdAt: "2026-12-29T05:00:00.000Z",
  },
  {
    id: "this-month",
    status: "APPROVED",
    dueAt: "2026-12-10T10:00:00.000Z", // Earlier in December
    createdAt: "2026-12-01T05:00:00.000Z",
  },
  {
    id: "last-month",
    status: "APPROVED",
    dueAt: "2026-11-15T10:00:00.000Z",
    createdAt: "2026-11-10T05:00:00.000Z",
  },
  {
    id: "no-due-today",
    status: "DRAFT",
    dueAt: null,
    createdAt: "2026-12-30T02:00:00.000Z", // 07:00 PKT today
  },
];

describe("client-task-filters", () => {
  it("filters daily tasks in PKT using dueAt or createdAt fallback", () => {
    const ids = filterTasksByPeriod(SAMPLE_TASKS, "daily", NOW).map((t) => t.id);
    expect(ids).toEqual(["today-due", "no-due-today"]);
  });

  it("filters weekly tasks across Mon-Sun PKT boundaries", () => {
    const ids = filterTasksByPeriod(SAMPLE_TASKS, "weekly", NOW).map((t) => t.id);
    expect(ids).toEqual(["today-due", "this-week", "no-due-today"]);
  });

  it("filters monthly tasks in current PKT month", () => {
    const ids = filterTasksByPeriod(SAMPLE_TASKS, "monthly", NOW).map((t) => t.id);
    // "this-week" is due 2027-01-01 (next month), so only Dec 2026 tasks match
    expect(ids).toEqual(["today-due", "this-month", "no-due-today"]);
  });

  it("computes progress from checklist items or status fallback", () => {
    expect(getTaskProgressPct("APPROVED", 0, 0)).toBe(100);
    expect(getTaskProgressPct("CANCELLED", 2, 4)).toBe(0);
    expect(getTaskProgressPct("IN_PROGRESS", 3, 4)).toBe(75);
    expect(getTaskProgressPct("IN_PROGRESS", 0, 0)).toBe(50);
    expect(getTaskProgressPct("IN_REVIEW", 0, 0)).toBe(85);
  });

  it("maps statuses to clean Kanban columns", () => {
    expect(getKanbanColumn("DRAFT")).toBe("todo");
    expect(getKanbanColumn("ASSIGNED")).toBe("todo");
    expect(getKanbanColumn("IN_PROGRESS")).toBe("in_progress");
    expect(getKanbanColumn("IN_REVIEW")).toBe("in_review");
    expect(getKanbanColumn("CHANGES_REQUESTED")).toBe("changes");
    expect(getKanbanColumn("APPROVED")).toBe("done");
    expect(getKanbanColumn("LOCKED")).toBe("done");
  });
});
