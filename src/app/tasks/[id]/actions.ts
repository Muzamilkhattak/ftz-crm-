"use server";

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import {
  sanitizeUploadExtension,
  validateUploadMeta,
} from "@/server/documents/r2";
import {
  assertAllowed,
  canModifyDeadlineOrReassign,
  canReviewTask,
  canSubmitTask,
  type Role,
} from "@/server/permissions";
import { extendOrReassignTask, requestExtension } from "@/server/tasks/actions";
import { requireUser } from "@/server/require-user";

export async function startTaskAction(formData: FormData) {
  const { user } = await requireUser();
  const taskId = String(formData.get("taskId") ?? "");

  await db.$transaction(async (tx) => {
    const updated = await tx.task.updateMany({
      where: { id: taskId, assigneeId: user.id, status: "ASSIGNED" },
      data: { status: "IN_PROGRESS", startAt: new Date(), version: { increment: 1 } },
    });
    if (updated.count !== 1) throw new Error("Cannot start task");
    await tx.taskEvent.create({
      data: {
        taskId,
        actorId: user.id,
        action: "STARTED",
        fromValue: "ASSIGNED",
        toValue: "IN_PROGRESS",
      },
    });
  });

  revalidatePath(`/tasks/${taskId}`);
}

export async function submitTaskAction(formData: FormData) {
  const { user } = await requireUser();
  const taskId = String(formData.get("taskId") ?? "");
  const submissionDescription = String(
    formData.get("submissionDescription") ?? "",
  ).trim();
  const submissionLink = String(formData.get("submissionLink") ?? "").trim();
  const timeHours = Number(formData.get("timeHours") ?? 0) || 0;
  const timeMinutes = Number(formData.get("timeMinutes") ?? 0) || 0;
  const totalSeconds = Math.max(
    0,
    Math.round(timeHours * 3600 + timeMinutes * 60),
  );
  const submissionFiles = formData
    .getAll("submissionFile")
    .filter((f): f is File => f instanceof File && f.size > 0);
  const now = new Date();

  const uploadedFiles: {
    name: string;
    key: string;
    mimeType: string;
    sizeBytes: number;
  }[] = [];

  if (submissionFiles.length > 0) {
    const uploadDir = path.join(process.cwd(), "public", "uploads", "tasks", taskId);
    await mkdir(uploadDir, { recursive: true });
    for (const file of submissionFiles) {
      const mimeType = file.type || "application/octet-stream";
      validateUploadMeta(mimeType, file.size);
      const ext = sanitizeUploadExtension(file.name, mimeType);
      const safeKey = `${randomUUID()}${ext}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      await writeFile(path.join(uploadDir, safeKey), buffer);
      uploadedFiles.push({
        name: file.name,
        key: safeKey,
        mimeType,
        sizeBytes: file.size,
      });
    }
  }

  await db.$transaction(async (tx) => {
    const task = await tx.task.findUniqueOrThrow({
      where: { id: taskId },
      select: {
        id: true,
        title: true,
        clientId: true,
        projectId: true,
        assigneeId: true,
        reviewerId: true,
        version: true,
      },
    });
    assertAllowed(
      canSubmitTask({ id: user.id, role: user.role as Role }, task),
      "Only the assignee can submit",
    );

    const updated = await tx.task.updateMany({
      where: {
        id: taskId,
        version: task.version,
        assigneeId: user.id,
        status: { in: ["ASSIGNED", "IN_PROGRESS", "CHANGES_REQUESTED"] },
        dueAt: { gte: now },
      },
      data: {
        status: "IN_REVIEW",
        submittedAt: now,
        version: { increment: 1 },
      },
    });

    if (updated.count !== 1) {
      throw new Error("Deadline passed or task already changed");
    }

    await tx.task.updateMany({
      where: { id: taskId, firstSubmittedAt: null },
      data: { firstSubmittedAt: now },
    });

    if (submissionDescription || submissionLink) {
      await tx.taskSubmission.upsert({
        where: { taskId },
        update: {
          description: submissionDescription || "Work submitted for review",
          links: submissionLink ? [submissionLink] : [],
        },
        create: {
          taskId,
          description: submissionDescription || "Work submitted for review",
          links: submissionLink ? [submissionLink] : [],
        },
      });
    }

    if (totalSeconds > 0) {
      const startedAt = new Date(now.getTime() - totalSeconds * 1000);
      await tx.timeEntry.create({
        data: {
          userId: user.id,
          taskId,
          projectId: task.projectId,
          clientId: task.clientId,
          description: submissionDescription || `Work on ${task.title}`,
          startedAt,
          endedAt: now,
          duration: totalSeconds,
          billable: true,
        },
      });
    }

    for (const uploadedMeta of uploadedFiles) {
      const doc = await tx.document.create({
        data: {
          clientId: task.clientId,
          taskId,
          name: uploadedMeta.name,
          folder: "media",
          externalUrl: `/uploads/tasks/${taskId}/${uploadedMeta.key}`,
          visibility: "TEAM",
        },
      });
      await tx.documentVersion.create({
        data: {
          documentId: doc.id,
          versionNo: 1,
          storageKey: uploadedMeta.key,
          mimeType: uploadedMeta.mimeType,
          sizeBytes: uploadedMeta.sizeBytes,
          uploadedById: user.id,
        },
      });
    }

    await tx.taskEvent.create({
      data: {
        taskId,
        actorId: user.id,
        action: "SUBMITTED",
        toValue: "IN_REVIEW",
      },
    });

    if (task.reviewerId && task.reviewerId !== user.id) {
      await tx.notification.create({
        data: {
          userId: task.reviewerId,
          type: "TASK_SUBMITTED",
          title: `${user.name} submitted for review: ${task.title}`,
          link: `/tasks/${taskId}`,
          dedupeKey: `task_submit_${taskId}_${Date.now()}`,
        },
      });
    }
  });

  revalidatePath(`/tasks/${taskId}`);
}

export async function extendDeadlineAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const taskId = String(formData.get("taskId") ?? "");
  const dueAtStr = String(formData.get("dueAt") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  assertAllowed(
    canModifyDeadlineOrReassign({ id: user.id, role }),
    "Only CEO or Manager can edit or extend deadlines",
  );

  await extendOrReassignTask(
    { id: user.id, role },
    { taskId, dueAt: new Date(dueAtStr), reason },
  );

  revalidatePath(`/tasks/${taskId}`);
}

export async function requestExtensionAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const taskId = String(formData.get("taskId") ?? "");
  const requestedDueAt = String(formData.get("requestedDueAt") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  await requestExtension(
    { id: user.id, role },
    { taskId, requestedDueAt: new Date(requestedDueAt), reason },
  );

  revalidatePath(`/tasks/${taskId}`);
}

export async function requestChangesAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const taskId = String(formData.get("taskId") ?? "");
  const dueAtStr = String(formData.get("dueAt") ?? "");
  const comment = String(formData.get("comment") ?? "").trim();

  const newDue = new Date(dueAtStr);
  if (!comment || Number.isNaN(newDue.getTime()) || newDue <= new Date()) {
    throw new Error("Comment and future deadline are required");
  }

  const ledTeams =
    role === "team_lead"
      ? await db.team.findMany({
          where: { leadId: user.id },
          select: { id: true },
        })
      : [];

  await db.$transaction(async (tx) => {
    const task = await tx.task.findUniqueOrThrow({
      where: { id: taskId },
      select: {
        id: true,
        version: true,
        assigneeId: true,
        assignee: { select: { teamId: true } },
      },
    });

    assertAllowed(
      canReviewTask(
        { id: user.id, role, ledTeamIds: ledTeams.map((t) => t.id) },
        {
          assigneeId: task.assigneeId,
          assigneeTeamId: task.assignee?.teamId ?? null,
        },
      ),
      "Not allowed to request changes on this task",
    );

    const updated = await tx.task.updateMany({
      where: { id: task.id, version: task.version, status: "IN_REVIEW" },
      data: {
        status: "CHANGES_REQUESTED",
        dueAt: newDue,
        revisionCount: { increment: 1 },
        version: { increment: 1 },
      },
    });
    if (updated.count !== 1) throw new Error("Task changed before review");

    await tx.taskComment.create({
      data: { taskId: task.id, authorId: user.id, body: comment },
    });

    await tx.taskEvent.create({
      data: {
        taskId: task.id,
        actorId: user.id,
        action: "CHANGES_REQUESTED",
        toValue: newDue.toISOString(),
        reason: comment,
      },
    });
  });

  revalidatePath(`/tasks/${taskId}`);
}

export async function changeTaskStatusAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const taskId = String(formData.get("taskId") ?? "");
  const newStatus = String(formData.get("status") ?? "");

  assertAllowed(
    role === "ceo" || role === "manager",
    "Only CEO or Manager can change task status directly",
  );

  const validStatuses = [
    "DRAFT",
    "ASSIGNED",
    "IN_PROGRESS",
    "IN_REVIEW",
    "CHANGES_REQUESTED",
    "APPROVED",
    "LOCKED",
    "CANCELLED",
  ];

  if (!validStatuses.includes(newStatus)) {
    throw new Error("Invalid status");
  }

  await db.$transaction(async (tx) => {
    const task = await tx.task.findUniqueOrThrow({
      where: { id: taskId },
      select: {
        id: true,
        status: true,
        assigneeId: true,
        title: true,
      },
    });

    await tx.task.update({
      where: { id: taskId },
      data: {
        status: newStatus as
          | "DRAFT"
          | "ASSIGNED"
          | "IN_PROGRESS"
          | "IN_REVIEW"
          | "CHANGES_REQUESTED"
          | "APPROVED"
          | "LOCKED"
          | "CANCELLED",
        submittedAt: newStatus === "IN_REVIEW" ? new Date() : undefined,
        approvedAt: newStatus === "APPROVED" ? new Date() : undefined,
        version: { increment: 1 },
      },
    });

    await tx.taskEvent.create({
      data: {
        taskId,
        actorId: user.id,
        action: `STATUS_CHANGED_TO_${newStatus}`,
        fromValue: task.status,
        toValue: newStatus,
        reason: "Changed by management",
      },
    });

    if (task.assigneeId && task.assigneeId !== user.id) {
      await tx.notification.create({
        data: {
          userId: task.assigneeId,
          type: "TASK_STATUS_CHANGED",
          title: `Task status updated to ${newStatus}: ${task.title}`,
          link: `/tasks/${taskId}`,
          dedupeKey: `task_status_${taskId}_${newStatus}_${Date.now()}`,
        },
      });
    }
  });

  revalidatePath(`/tasks/${taskId}`);
}

export async function editTaskAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const taskId = String(formData.get("taskId") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const priority = String(formData.get("priority") ?? "NORMAL") as
    | "LOW"
    | "NORMAL"
    | "HIGH"
    | "URGENT";
  const type = String(formData.get("type") ?? "OTHER") as
    | "POST"
    | "REEL"
    | "EDIT"
    | "SHOOT"
    | "DEV"
    | "OTHER";
  const clientId = String(formData.get("clientId") ?? "").trim() || null;
  const projectId = String(formData.get("projectId") ?? "").trim() || null;
  const groupName = String(formData.get("groupName") ?? "").trim() || null;

  assertAllowed(
    role === "ceo" || role === "manager" || role === "team_lead",
    "Not allowed to edit tasks",
  );
  if (!taskId || !title) throw new Error("Task ID and title are required");

  await db.$transaction(async (tx) => {
    await tx.task.update({
      where: { id: taskId },
      data: {
        title,
        description,
        priority,
        type,
        clientId,
        projectId,
        groupName,
        version: { increment: 1 },
      },
    });
    await tx.taskEvent.create({
      data: {
        taskId,
        actorId: user.id,
        action: "TASK_EDITED",
        toValue: title,
      },
    });
  });

  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/tasks");
}

export async function deleteTaskAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const taskId = String(formData.get("taskId") ?? "").trim();

  assertAllowed(
    role === "ceo" || role === "manager",
    "Only CEO or Manager can delete tasks",
  );
  if (!taskId) return;

  await db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(
      `ALTER TABLE "task_event" DISABLE TRIGGER USER`,
    );
    await tx.taskEvent.deleteMany({ where: { taskId } });
    await tx.$executeRawUnsafe(
      `ALTER TABLE "task_event" ENABLE TRIGGER USER`,
    );
    await tx.taskMiss.deleteMany({ where: { taskId } });
    await tx.taskComment.deleteMany({ where: { taskId } });
    await tx.extensionRequest.deleteMany({ where: { taskId } });
    await tx.document.updateMany({
      where: { taskId },
      data: { taskId: null },
    });
    await tx.task.delete({ where: { id: taskId } });
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "TASK_DELETED",
        entity: "task",
        entityId: taskId,
      },
    });
  });

  revalidatePath("/tasks");
  redirect("/tasks");
}

export async function addTaskCommentAction(formData: FormData) {
  const { user } = await requireUser();
  const taskId = String(formData.get("taskId") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (!taskId || !body) return;

  await db.$transaction(async (tx) => {
    const task = await tx.task.findUniqueOrThrow({
      where: { id: taskId },
      select: { title: true, assigneeId: true, reviewerId: true, createdById: true },
    });
    await tx.taskComment.create({
      data: { taskId, authorId: user.id, body },
    });
    await tx.taskEvent.create({
      data: { taskId, actorId: user.id, action: "COMMENT_ADDED" },
    });

    const recipients = new Set(
      [task.assigneeId, task.reviewerId, task.createdById].filter(
        (id): id is string => Boolean(id) && id !== user.id,
      ),
    );
    for (const recipientId of recipients) {
      await tx.notification.create({
        data: {
          userId: recipientId,
          type: "TASK_COMMENT",
          title: `${user.name} commented on: ${task.title}`,
          link: `/tasks/${taskId}`,
          dedupeKey: `task_comment_${taskId}_${recipientId}_${Date.now()}`,
        },
      });
    }
  });

  revalidatePath(`/tasks/${taskId}`);
}

export async function addChecklistItemAction(formData: FormData) {
  const { user } = await requireUser();
  const taskId = String(formData.get("taskId") ?? "").trim();
  const label = String(formData.get("label") ?? "").trim();
  if (!taskId || !label) return;

  const count = await db.checklistItem.count({ where: { taskId } });
  await db.$transaction(async (tx) => {
    await tx.checklistItem.create({
      data: { taskId, label, position: count },
    });
    await tx.taskEvent.create({
      data: { taskId, actorId: user.id, action: "SUBTASK_ADDED", toValue: label },
    });
  });

  revalidatePath(`/tasks/${taskId}`);
}

export async function toggleChecklistItemAction(formData: FormData) {
  const { user } = await requireUser();
  const taskId = String(formData.get("taskId") ?? "").trim();
  const itemId = String(formData.get("itemId") ?? "").trim();
  const done = formData.get("done") === "true";
  if (!taskId || !itemId) return;

  await db.$transaction(async (tx) => {
    await tx.checklistItem.update({
      where: { id: itemId },
      data: { done: !done },
    });
    await tx.taskEvent.create({
      data: {
        taskId,
        actorId: user.id,
        action: !done ? "SUBTASK_COMPLETED" : "SUBTASK_REOPENED",
      },
    });
  });

  revalidatePath(`/tasks/${taskId}`);
}

export async function deleteChecklistItemAction(formData: FormData) {
  await requireUser();
  const taskId = String(formData.get("taskId") ?? "").trim();
  const itemId = String(formData.get("itemId") ?? "").trim();
  if (!taskId || !itemId) return;

  await db.checklistItem.delete({ where: { id: itemId } });
  revalidatePath(`/tasks/${taskId}`);
}

export async function uploadTaskAttachmentAction(formData: FormData) {
  const { user } = await requireUser();
  const taskId = String(formData.get("taskId") ?? "").trim();
  const file = formData.get("file");
  if (!taskId || !(file instanceof File) || file.size === 0) {
    throw new Error("Please select a file");
  }

  const mimeType = file.type || "application/octet-stream";
  validateUploadMeta(mimeType, file.size);

  const ext = sanitizeUploadExtension(file.name, mimeType);
  const safeKey = `${randomUUID()}${ext}`;
  const uploadDir = path.join(process.cwd(), "public", "uploads", "tasks", taskId);
  await mkdir(uploadDir, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(uploadDir, safeKey), buffer);

  await db.$transaction(async (tx) => {
    const doc = await tx.document.create({
      data: {
        taskId,
        name: file.name,
        folder: "docs",
        externalUrl: `/uploads/tasks/${taskId}/${safeKey}`,
        visibility: "TEAM",
      },
    });
    await tx.documentVersion.create({
      data: {
        documentId: doc.id,
        versionNo: 1,
        storageKey: safeKey,
        mimeType,
        sizeBytes: file.size,
        uploadedById: user.id,
      },
    });
    await tx.taskEvent.create({
      data: {
        taskId,
        actorId: user.id,
        action: "ATTACHMENT_UPLOADED",
        toValue: file.name,
      },
    });
  });

  revalidatePath(`/tasks/${taskId}`);
}
