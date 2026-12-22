"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import {
  assertAllowed,
  canModifyDeadlineOrReassign,
  type Role,
} from "@/server/permissions";
import { requireUser } from "@/server/require-user";

export async function rescheduleTaskFromCalendarAction(input: {
  taskId: string;
  targetDateIso: string; // YYYY-MM-DD
}) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const { taskId, targetDateIso } = input;
  if (!taskId || !/^\d{4}-\d{2}-\d{2}$/.test(targetDateIso)) {
    throw new Error("Invalid task or date");
  }

  const task = await db.task.findUniqueOrThrow({
    where: { id: taskId },
    select: {
      id: true,
      status: true,
      dueAt: true,
      assigneeId: true,
      assignee: { select: { teamId: true } },
    },
  });

  if (task.status === "LOCKED") {
    throw new Error("Locked tasks cannot be rescheduled via drag and drop");
  }

  const isManagerOrCeo = canModifyDeadlineOrReassign({ id: user.id, role });
  const isTeamLead = role === "team_lead";
  const isOwnAssignee = task.assigneeId === user.id;

  assertAllowed(
    isManagerOrCeo || isTeamLead || isOwnAssignee,
    "Not allowed to reschedule this task",
  );

  const prev = task.dueAt ?? new Date();
  const [y, m, d] = targetDateIso.split("-").map(Number);
  const nextDue = new Date(
    Date.UTC(
      y,
      m - 1,
      d,
      prev.getUTCHours() || 12,
      prev.getUTCMinutes() || 0,
      0,
    ),
  );

  await db.$transaction(async (tx) => {
    await tx.task.update({
      where: { id: taskId },
      data: {
        dueAt: nextDue,
        originalDueAt: task.dueAt ? undefined : nextDue,
        version: { increment: 1 },
      },
    });
    await tx.taskEvent.create({
      data: {
        taskId,
        actorId: user.id,
        action: "CALENDAR_RESCHEDULED",
        fromValue: task.dueAt ? task.dueAt.toISOString() : null,
        toValue: nextDue.toISOString(),
      },
    });
  });

  revalidatePath("/calendar");
  revalidatePath("/tasks");
  revalidatePath("/social-calendar");
}

export async function updateTaskFromCalendarAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const taskId = String(formData.get("taskId") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const assigneeId = String(formData.get("assigneeId") ?? "").trim() || null;
  const priority = String(formData.get("priority") ?? "NORMAL") as
    | "LOW"
    | "NORMAL"
    | "HIGH"
    | "URGENT";
  const dueAtStr = String(formData.get("dueAt") ?? "").trim();

  if (!taskId || !title) throw new Error("Task ID and title are required");

  assertAllowed(
    role === "ceo" || role === "manager" || role === "team_lead",
    "Only CEO, Manager, or Team Lead can edit/assign tasks from calendar",
  );

  const dueAt = dueAtStr ? new Date(dueAtStr) : null;

  await db.$transaction(async (tx) => {
    const existing = await tx.task.findUniqueOrThrow({
      where: { id: taskId },
      select: { status: true, assigneeId: true, dueAt: true },
    });

    await tx.task.update({
      where: { id: taskId },
      data: {
        title,
        priority,
        ...(assigneeId !== null ? { assigneeId } : {}),
        ...(dueAt ? { dueAt } : {}),
        version: { increment: 1 },
      },
    });

    await tx.taskEvent.create({
      data: {
        taskId,
        actorId: user.id,
        action: "CALENDAR_UPDATED",
        toValue: title,
      },
    });

    if (assigneeId && assigneeId !== existing.assigneeId && assigneeId !== user.id) {
      await tx.notification.create({
        data: {
          userId: assigneeId,
          type: "TASK_ASSIGNED",
          title: `Task assigned to you: ${title}`,
          link: `/tasks/${taskId}`,
          dedupeKey: `cal_assign_${taskId}_${assigneeId}_${Date.now()}`,
        },
      });
    }
  });

  revalidatePath("/calendar");
  revalidatePath("/tasks");
  revalidatePath(`/tasks/${taskId}`);
}
