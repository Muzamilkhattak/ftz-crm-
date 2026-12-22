import { db } from "@/server/db";
import { type Task, type User } from "@/generated/prisma/client";

export async function notifyTaskAssigned(task: Task, assignee: User) {
  "use server";

  await db.notification.create({
    data: {
      userId: assignee.id,
      type: "TASK_ASSIGNED",
      title: `New task assigned: ${task.title}`,
      link: `/tasks/${task.id}`,
      dedupeKey: `task_assigned_${task.id}`,
    },
  });
}

export async function notifyTaskSubmitted(task: Task, reviewer: User) {
  "use server";

  await db.notification.create({
    data: {
      userId: reviewer.id,
      type: "TASK_SUBMITTED",
      title: `Task submitted for review: ${task.title}`,
      link: `/tasks/${task.id}`,
      dedupeKey: `task_submitted_${task.id}`,
    },
  });
}

export async function notifyTaskApproved(task: Task, assignee: User) {
  "use server";

  await db.notification.create({
    data: {
      userId: assignee.id,
      type: "TASK_APPROVED",
      title: `Task approved: ${task.title}`,
      link: `/tasks/${task.id}`,
      dedupeKey: `task_approved_${task.id}`,
    },
  });
}

export async function notifyTaskRejected(task: Task, assignee: User) {
  "use server";

  await db.notification.create({
    data: {
      userId: assignee.id,
      type: "TASK_REJECTED",
      title: `Changes requested on: ${task.title}`,
      link: `/tasks/${task.id}`,
      dedupeKey: `task_rejected_${task.id}`,
    },
  });
}

export async function notifyTaskOverdue(task: Task, assignee: User) {
  "use server";

  await db.notification.create({
    data: {
      userId: assignee.id,
      type: "TASK_OVERDUE",
      title: `Task overdue: ${task.title}`,
      link: `/tasks/${task.id}`,
      dedupeKey: `task_overdue_${task.id}`,
    },
  });
}

export async function notifyTaskToManager(
  task: Task,
  manager: User,
  eventType: string,
) {
  "use server";

  const titleMap: Record<string, string> = {
    TASK_ASSIGNED: `Task assigned: ${task.title}`,
    TASK_SUBMITTED: `Task submitted for review: ${task.title}`,
    TASK_APPROVED: `Task approved: ${task.title}`,
    TASK_REJECTED: `Changes requested: ${task.title}`,
  };

  await db.notification.create({
    data: {
      userId: manager.id,
      type: eventType,
      title: titleMap[eventType] || eventType,
      link: `/tasks/${task.id}`,
      dedupeKey: `manager_${eventType}_${task.id}`,
    },
  });
}
