import Link from "next/link";
import { ArrowRelay, LetterRoll } from "@/components/ui/interactive-effects";

interface Task {
  id: string;
  title: string;
  status: "Done" | "Today" | "Tomorrow";
  statusColor: string;
}

export function TasksWidget({ tasks = [] }: { tasks?: Task[] }) {
  if (tasks.length === 0) {
    return (
      <div className="fx-tracing-outline rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[16px] font-semibold text-[var(--foreground)]">Tasks</h3>
          <Link
            href="/tasks"
            className="group inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--fx-accent)]"
          >
            <LetterRoll text="View All" />
            <ArrowRelay iconClassName="h-3 w-3" />
          </Link>
        </div>
        <p className="text-sm text-[var(--muted-foreground)]">No tasks available</p>
      </div>
    );
  }

  return (
    <div className="fx-tracing-outline rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[16px] font-semibold text-[var(--foreground)]">Tasks</h3>
        <Link
          href="/tasks"
          className="group inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--fx-accent)]"
        >
          <LetterRoll text="View All" />
          <ArrowRelay iconClassName="h-3 w-3" />
        </Link>
      </div>

      <div className="space-y-2">
        {tasks.map((task) => (
          <div
            key={task.id}
            className="fx-tracing-outline flex items-center justify-between gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-3 transition-colors hover:bg-[var(--surface-muted)]"
          >
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={task.status === "Done"}
                readOnly
                className="h-4 w-4 rounded border-gray-300"
              />
              <span className="text-[14px] text-[var(--foreground)]">{task.title}</span>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${task.statusColor}`}>
              {task.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
