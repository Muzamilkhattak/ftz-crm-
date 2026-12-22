"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FaCheck,
  FaCommentDots,
  FaFilm,
  FaImage,
  FaRotateLeft,
  FaScissors,
  FaVideo,
} from "react-icons/fa6";

export type SmmPipelineTask = {
  id: string;
  title: string;
  type: string;
  platform: string | null;
  clientName: string | null;
  assigneeName: string | null;
  dueAt: string | null;
  stage: string;
  commentCount: number;
};

export const SMM_STAGES = [
  {
    key: "POST_TASK",
    label: "Post Task",
    header: "bg-slate-100 text-slate-800 border-slate-300",
    dot: "bg-slate-500",
    icon: FaImage,
  },
  {
    key: "EDITING",
    label: "Editing Phase",
    header: "bg-amber-50 text-amber-800 border-amber-300",
    dot: "bg-amber-500",
    icon: FaScissors,
  },
  {
    key: "REVIEW",
    label: "Review",
    header: "bg-purple-50 text-purple-800 border-purple-300",
    dot: "bg-purple-500",
    icon: FaVideo,
  },
  {
    key: "REVISION",
    label: "Revision",
    header: "bg-orange-50 text-orange-800 border-orange-300",
    dot: "bg-orange-500",
    icon: FaRotateLeft,
  },
  {
    key: "APPROVED",
    label: "Approved / Completed",
    header: "bg-emerald-50 text-emerald-800 border-emerald-300",
    dot: "bg-emerald-600",
    icon: FaCheck,
  },
] as const;

function normalizeStage(raw: string | null | undefined): string {
  switch (raw) {
    case "EDITING":
      return "EDITING";
    case "REVIEW":
    case "PENDING_APPROVAL":
      return "REVIEW";
    case "REVISION":
    case "CHANGES_REQUESTED":
      return "REVISION";
    case "APPROVED":
    case "PUBLISHED":
    case "COMPLETED":
      return "APPROVED";
    default:
      return "POST_TASK";
  }
}

export function SmmPipelineBoard({
  initialTasks,
  moveAction,
}: {
  initialTasks: SmmPipelineTask[];
  moveAction: (input: { taskId: string; stage: string }) => Promise<void>;
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState<SmmPipelineTask[]>(
    initialTasks.map((t) => ({ ...t, stage: normalizeStage(t.stage) })),
  );
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function moveTask(taskId: string, targetStage: string) {
    const task = tasks.find((t) => t.id === taskId);
    if (!task || task.stage === targetStage) return;

    const prevStage = task.stage;
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, stage: targetStage } : t)),
    );
    setFeedback(null);

    startTransition(async () => {
      try {
        await moveAction({ taskId, stage: targetStage });
        const label =
          SMM_STAGES.find((s) => s.key === targetStage)?.label ?? targetStage;
        setFeedback(`Moved "${task.title}" → ${label}`);
        router.refresh();
      } catch {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, stage: prevStage } : t)),
        );
        setFeedback("Could not move post stage (permission or server error).");
      }
    });
  }

  return (
    <div className="space-y-3">
      {feedback && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700">
          {isPending ? "Updating..." : feedback}
        </div>
      )}

      <div className="grid gap-3 overflow-x-auto pb-2 lg:grid-cols-5">
        {SMM_STAGES.map((stage) => {
          const stageTasks = tasks.filter((t) => t.stage === stage.key);
          const StageIcon = stage.icon;
          return (
            <div
              key={stage.key}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (draggingId) {
                  moveTask(draggingId, stage.key);
                  setDraggingId(null);
                }
              }}
              className="flex min-w-[230px] flex-col rounded-2xl border border-slate-200 bg-slate-50/70 p-2.5"
            >
              <div
                className={`mb-2.5 flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold ${stage.header}`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <StageIcon className="h-3.5 w-3.5" />
                  {stage.label}
                </span>
                <span className="rounded-full bg-white/80 px-2 py-0.5 tabular-nums">
                  {stageTasks.length}
                </span>
              </div>

              <div className="flex-1 space-y-2">
                {stageTasks.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-[11px] text-slate-400">
                    Drop post here
                  </div>
                ) : (
                  stageTasks.map((t) => (
                    <div
                      key={t.id}
                      draggable
                      onDragStart={() => setDraggingId(t.id)}
                      onDragEnd={() => setDraggingId(null)}
                      className="cursor-grab space-y-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition-all hover:border-blue-300 active:cursor-grabbing"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/tasks/${t.id}`}
                          className="text-xs font-bold leading-snug text-slate-900 hover:text-blue-600 hover:underline"
                        >
                          {t.title}
                        </Link>
                        {t.type === "REEL" ? (
                          <FaFilm className="mt-0.5 h-3 w-3 shrink-0 text-purple-600" />
                        ) : (
                          <FaImage className="mt-0.5 h-3 w-3 shrink-0 text-blue-600" />
                        )}
                      </div>

                      <div className="text-[11px] text-slate-500">
                        {t.platform ?? t.type} · {t.clientName ?? "Internal"}
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>{t.assigneeName ?? "Unassigned"}</span>
                        <span className="inline-flex items-center gap-1">
                          <FaCommentDots className="h-2.5 w-2.5" />
                          {t.commentCount}
                        </span>
                      </div>

                      <select
                        aria-label={`Move ${t.title} to stage`}
                        value={t.stage}
                        onChange={(e) => moveTask(t.id, e.target.value)}
                        className="h-7 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-700"
                      >
                        {SMM_STAGES.map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
