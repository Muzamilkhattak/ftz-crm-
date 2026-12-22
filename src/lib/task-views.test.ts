import { describe, expect, it } from "vitest";
import {
  canDragTask,
  filterTasks,
  getMonthCalendarDays,
  type TaskSummary,
} from "./task-views";

const sampleTasks: TaskSummary[] = [
  {
    id: "t1",
    title: "Design reel",
    status: "IN_PROGRESS",
    priority: "HIGH",
    clientId: "c1",
    clientName: "Acme",
    assigneeId: "u1",
    assigneeName: "Ali",
    dueAt: "2026-12-10T13:00:00.000Z",
  },
  {
    id: "t2",
    title: "Monthly shoot",
    status: "LOCKED",
    priority: "URGENT",
    clientId: "c2",
    clientName: "Beta",
    assigneeId: "u2",
    assigneeName: "Sara",
    dueAt: "2026-12-01T13:00:00.000Z",
  },
];

describe("task-views (Step 2.8)", () => {
  it("forbids dragging a card into or out of LOCKED", () => {
    expect(canDragTask("LOCKED", "ASSIGNED")).toBe(false);
    expect(canDragTask("LOCKED", "IN_PROGRESS")).toBe(false);
    expect(canDragTask("IN_PROGRESS", "LOCKED")).toBe(false);
    expect(canDragTask("ASSIGNED", "LOCKED")).toBe(false);
    expect(canDragTask("IN_PROGRESS", "IN_PROGRESS")).toBe(false);

    expect(canDragTask("ASSIGNED", "IN_PROGRESS")).toBe(true);
    expect(canDragTask("IN_PROGRESS", "IN_REVIEW")).toBe(true);
  });

  it("filters tasks by status and search query", () => {
    expect(filterTasks(sampleTasks, { status: "LOCKED" })).toHaveLength(1);
    expect(filterTasks(sampleTasks, { search: "acme" })).toHaveLength(1);
    expect(filterTasks(sampleTasks, { status: "ALL" })).toHaveLength(2);
  });

  it("starts calendar grid on Monday", () => {
    const days = getMonthCalendarDays(2026, 11); // December 2026
    expect(days).toHaveLength(42);
    expect(days[0].getUTCDay()).toBe(1); // Monday
  });
});
