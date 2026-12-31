'use server';

import { revalidatePath } from 'next/cache';
import type { TaskStatus } from '@/generated/prisma/client';
import { db } from '@/server/db';
import { requireUser } from '@/server/require-user';
import { notifyTaskSubmitted, notifyTaskApproved, notifyTaskRejected } from '@/server/tasks/notifications';

export async function updateTaskStatus(taskId: string, newStatus: string) {
  const { user } = await requireUser();

  const task = await db.task.findUniqueOrThrow({
    where: { id: taskId },
    include: {
      assignee: true,
      reviewer: true,
    },
  });

  // Check permissions
  const isCeoOrManager = user.role === 'ceo' || user.role === 'manager';
  const isAssignee = task.assigneeId === user.id;
  const isReviewer = task.reviewerId === user.id;

  if (!isCeoOrManager && !isAssignee && !isReviewer) {
    throw new Error('Not authorized to update this task');
  }

  // If task is already in the requested status, return it cleanly (avoid duplicate/self-transition errors)
  if (task.status === newStatus) {
    return task;
  }

  const validStatuses = [
    'DRAFT',
    'ASSIGNED',
    'IN_PROGRESS',
    'IN_REVIEW',
    'CHANGES_REQUESTED',
    'APPROVED',
    'LOCKED',
    'CANCELLED',
  ];

  if (!validStatuses.includes(newStatus)) {
    throw new Error(`Invalid status: ${newStatus}`);
  }

  // Validate status transitions based on role (never allow self-approval)
  if (!isCeoOrManager) {
    if (
      (newStatus === 'APPROVED' || newStatus === 'CHANGES_REQUESTED') &&
      (!isReviewer || isAssignee)
    ) {
      throw new Error('Only the assigned reviewer or management can approve or request changes');
    }

    if (newStatus === 'LOCKED' || newStatus === 'CANCELLED') {
      throw new Error('Only CEO or Manager can lock or cancel tasks');
    }

    const validTransitions: Record<string, string[]> = {
      DRAFT: ['ASSIGNED', 'IN_PROGRESS', 'IN_REVIEW'],
      ASSIGNED: ['DRAFT', 'IN_PROGRESS', 'IN_REVIEW'],
      IN_PROGRESS: ['ASSIGNED', 'IN_REVIEW'],
      IN_REVIEW: ['IN_PROGRESS', 'CHANGES_REQUESTED', 'APPROVED'],
      CHANGES_REQUESTED: ['ASSIGNED', 'IN_PROGRESS', 'IN_REVIEW'],
      APPROVED: ['CHANGES_REQUESTED', 'IN_REVIEW'],
      LOCKED: [],
      CANCELLED: [],
    };

    if (!validTransitions[task.status]?.includes(newStatus)) {
      throw new Error(`Cannot transition from ${task.status} to ${newStatus}`);
    }
  }

  const updated = await db.task.update({
    where: { id: taskId },
    data: {
      status: newStatus as TaskStatus,
      submittedAt: newStatus === 'IN_REVIEW' ? new Date() : task.submittedAt,
      approvedAt: newStatus === 'APPROVED' ? new Date() : task.approvedAt,
      version: { increment: 1 },
    },
    include: {
      assignee: true,
      reviewer: true,
    },
  });

  // Create event log
  await db.taskEvent.create({
    data: {
      taskId,
      actorId: user.id,
      action: `STATUS_CHANGED_TO_${newStatus}`,
      fromValue: task.status,
      toValue: newStatus,
      reason: isCeoOrManager ? 'Changed by management' : undefined,
    },
  });

  // Send notifications
  if (newStatus === 'IN_REVIEW' && updated.reviewer) {
    await notifyTaskSubmitted(task, updated.reviewer);
  } else if (newStatus === 'APPROVED' && updated.assignee) {
    await notifyTaskApproved(task, updated.assignee);
  } else if (newStatus === 'CHANGES_REQUESTED' && updated.assignee) {
    await notifyTaskRejected(task, updated.assignee);
  } else if (isCeoOrManager && updated.assignee && updated.assignee.id !== user.id) {
    // Notify assignee when CEO/Manager changes status
    await db.notification.create({
      data: {
        userId: updated.assignee.id,
        type: 'TASK_STATUS_CHANGED',
        title: `Task status updated: ${task.title}`,
        link: `/tasks/${task.id}`,
        dedupeKey: `task_status_${task.id}_${newStatus}`,
      },
    });
  }

  revalidatePath('/tasks/my-tasks');
  revalidatePath('/tasks');
  revalidatePath('/dashboard');
  return updated;
}

export async function addTaskComment(taskId: string, body: string) {
  const { user } = await requireUser();

  if (!body.trim()) {
    throw new Error('Comment cannot be empty');
  }

  const task = await db.task.findUniqueOrThrow({
    where: { id: taskId },
  });

  // Check if user has access to this task
  if (
    task.assigneeId !== user.id &&
    task.reviewerId !== user.id &&
    task.createdById !== user.id &&
    user.role !== 'ceo' &&
    user.role !== 'manager'
  ) {
    throw new Error('Not authorized to comment on this task');
  }

  const comment = await db.taskComment.create({
    data: {
      taskId,
      authorId: user.id,
      body: body.trim(),
    },
    include: {
      author: { select: { name: true } },
    },
  });

  return comment;
}

export async function addTaskSubmission(
  taskId: string,
  data: { description: string; links: string[] }
) {
  const { user } = await requireUser();

  if (!data.description.trim()) {
    throw new Error('Submission description cannot be empty');
  }

  const task = await db.task.findUniqueOrThrow({
    where: { id: taskId },
  });

  // Only assignee can submit
  if (task.assigneeId !== user.id) {
    throw new Error('Only the assignee can submit work details');
  }

  // Check if submission already exists
  const existingSubmission = await db.taskSubmission.findUnique({
    where: { taskId },
  });

  if (existingSubmission) {
    // Update existing submission
    const updated = await db.taskSubmission.update({
      where: { taskId },
      data: {
        description: data.description.trim(),
        links: data.links.filter((link) => link.trim() !== ''),
      },
    });
    return updated;
  } else {
    // Create new submission
    const submission = await db.taskSubmission.create({
      data: {
        taskId,
        description: data.description.trim(),
        links: data.links.filter((link) => link.trim() !== ''),
      },
    });
    return submission;
  }
}

export async function getTaskDetail(taskId: string) {
  const { user } = await requireUser();

  const task = await db.task.findUniqueOrThrow({
    where: { id: taskId },
    include: {
      client: { select: { company: true } },
      assignee: { select: { id: true, name: true, teamId: true } },
      reviewer: { select: { id: true, name: true } },
      submission: true,
      comments: {
        include: { author: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
      },
      events: {
        orderBy: { createdAt: 'desc' },
        take: 20,
      },
    },
  });

  // Check access
  if (
    task.assigneeId !== user.id &&
    task.reviewerId !== user.id &&
    task.createdById !== user.id &&
    user.role !== 'ceo' &&
    user.role !== 'manager'
  ) {
    throw new Error('Not authorized to view this task');
  }

  return task;
}
