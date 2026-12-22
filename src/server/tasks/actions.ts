import { z } from "zod";
import { db } from "../db";
import {
  assertAllowed,
  canCreateOrAssignTask,
  canModifyDeadlineOrReassign,
  canRequestExtension,
  type Actor,
} from "../permissions";

export const requestExtensionSchema = z.object({
  taskId: z.string().min(1),
  requestedDueAt: z.coerce.date(),
  reason: z.string().trim().min(1, "Reason is required"),
});

export const extendOrReassignSchema = z.object({
  taskId: z.string().min(1),
  dueAt: z.coerce.date().optional(),
  assigneeId: z.string().min(1).optional(),
  reviewerId: z.string().min(1).optional(),
  reason: z.string().trim().min(1, "Reason is mandatory"),
});

export const cancelTaskSchema = z.object({
  taskId: z.string().min(1),
  reason: z.string().trim().min(1, "Reason is mandatory"),
});

export async function requestExtension(
  actor: Actor,
  rawInput: z.input<typeof requestExtensionSchema>,
) {
  assertAllowed(canRequestExtension(actor));
  const input = requestExtensionSchema.parse(rawInput);

  return db.$transaction(async (tx) => {
    const req = await tx.extensionRequest.create({
      data: {
        taskId: input.taskId,
        requestedById: actor.id,
        requestedDueAt: input.requestedDueAt,
        reason: input.reason,
        status: "PENDING",
      },
    });

    await tx.taskEvent.create({
      data: {
        taskId: input.taskId,
        actorId: actor.id,
        action: "EXTENSION_REQUESTED",
        toValue: input.requestedDueAt.toISOString(),
        reason: input.reason,
      },
    });

    return req;
  });
}

export async function extendOrReassignTask(
  actor: Actor,
  rawInput: z.input<typeof extendOrReassignSchema>,
) {
  assertAllowed(
    canModifyDeadlineOrReassign(actor),
    "Only CEO or Manager can extend or reassign tasks",
  );
  const input = extendOrReassignSchema.parse(rawInput);
  const now = new Date();

  if (input.dueAt && input.dueAt <= now) {
    throw new Error("New deadline must be in the future");
  }

  return db.$transaction(async (tx) => {
    const task = await tx.task.findUniqueOrThrow({
      where: { id: input.taskId },
      select: {
        id: true,
        status: true,
        dueAt: true,
        assigneeId: true,
        reviewerId: true,
        version: true,
      },
    });

    if (task.status === "LOCKED" && !input.dueAt) {
      throw new Error("A new future deadline is required for locked tasks");
    }

    const nextAssigneeId = input.assigneeId ?? task.assigneeId;
    const nextReviewerId = input.reviewerId ?? task.reviewerId;
    if (nextAssigneeId && nextReviewerId && nextAssigneeId === nextReviewerId) {
      throw new Error("Assignee and reviewer must be different people");
    }

    const updated = await tx.task.update({
      where: { id: task.id },
      data: {
        ...(input.dueAt ? { dueAt: input.dueAt } : {}),
        ...(input.assigneeId ? { assigneeId: input.assigneeId } : {}),
        ...(input.reviewerId ? { reviewerId: input.reviewerId } : {}),
        ...(task.status === "LOCKED"
          ? { status: "ASSIGNED", lockedAt: null }
          : {}),
        version: { increment: 1 },
      },
    });

    await tx.taskEvent.create({
      data: {
        taskId: task.id,
        actorId: actor.id,
        action: input.assigneeId ? "REASSIGNED" : "EXTENDED",
        fromValue: task.assigneeId ?? task.dueAt?.toISOString() ?? null,
        toValue: input.assigneeId ?? input.dueAt?.toISOString() ?? null,
        reason: input.reason,
      },
    });

    // Note: task_miss rows are never modified or deleted on reassignment.
    return updated;
  });
}

export async function cancelTask(
  actor: Actor,
  rawInput: z.input<typeof cancelTaskSchema>,
) {
  assertAllowed(
    canModifyDeadlineOrReassign(actor),
    "Only CEO or Manager can cancel tasks",
  );
  const input = cancelTaskSchema.parse(rawInput);

  return db.$transaction(async (tx) => {
    const task = await tx.task.update({
      where: { id: input.taskId },
      data: {
        status: "CANCELLED",
        version: { increment: 1 },
      },
    });

    await tx.taskEvent.create({
      data: {
        taskId: task.id,
        actorId: actor.id,
        action: "CANCELLED",
        toValue: "CANCELLED",
        reason: input.reason,
      },
    });

    return task;
  });
}

export async function createTaskAgain(
  actor: Actor,
  sourceTaskId: string,
  assigneeTeamId?: string | null,
) {
  assertAllowed(
    canCreateOrAssignTask(actor, assigneeTeamId),
    "Not allowed to create task again",
  );

  return db.$transaction(async (tx) => {
    const source = await tx.task.findUniqueOrThrow({
      where: { id: sourceTaskId },
      select: {
        id: true,
        clientId: true,
        title: true,
        description: true,
        type: true,
        priority: true,
        status: true,
      },
    });

    if (source.status !== "APPROVED" && source.status !== "CANCELLED") {
      throw new Error("Can only create again from APPROVED or CANCELLED tasks");
    }

    const copy = await tx.task.create({
      data: {
        clientId: source.clientId,
        title: source.title,
        description: source.description,
        type: source.type,
        priority: source.priority,
        status: "DRAFT",
        createdById: actor.id,
        parentTaskId: source.id,
      },
    });

    await tx.taskEvent.create({
      data: {
        taskId: copy.id,
        actorId: actor.id,
        action: "CREATED_AGAIN",
        fromValue: source.id,
        toValue: "DRAFT",
      },
    });

    return copy;
  });
}
