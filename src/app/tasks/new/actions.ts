"use server";

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Priority, TaskType } from "@/generated/prisma/client";
import { db } from "@/server/db";
import {
  sanitizeUploadExtension,
  validateUploadMeta,
} from "@/server/documents/r2";
import { canCreateOrAssignTask, type Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

const createTaskSchema = z.object({
  title: z.string().trim().min(1),
  description: z.string().trim().optional(),
  type: z.enum(["POST", "REEL", "EDIT", "SHOOT", "DEV", "OTHER"]).default("OTHER"),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
  clientId: z.string().optional(),
  projectId: z.string().optional(),
  groupName: z.string().trim().optional(),
  assigneeId: z.string().optional(),
  reviewerId: z.string().optional(),
  dueAt: z.string().optional(),
  attachmentFolder: z.string().trim().optional(),
});

export async function createTaskAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;

  const parsed = createTaskSchema.parse({
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    type: formData.get("type") || "OTHER",
    priority: formData.get("priority") || "NORMAL",
    clientId: formData.get("clientId") || undefined,
    projectId: formData.get("projectId") || undefined,
    groupName: formData.get("groupName") || undefined,
    assigneeId: formData.get("assigneeId") || undefined,
    reviewerId: formData.get("reviewerId") || undefined,
    dueAt: formData.get("dueAt") || undefined,
    attachmentFolder: formData.get("attachmentFolder") || "docs",
  });

  const canAssign =
    role === "ceo" ||
    role === "manager" ||
    role === "team_lead" ||
    canCreateOrAssignTask({ id: user.id, role }, null);
  const dueDate = parsed.dueAt ? new Date(parsed.dueAt) : null;
  const isAssigned =
    canAssign &&
    Boolean(parsed.assigneeId) &&
    Boolean(parsed.reviewerId) &&
    Boolean(dueDate) &&
    parsed.assigneeId !== parsed.reviewerId;

  const rawFiles = formData
    .getAll("attachments")
    .filter((f): f is File => f instanceof File && f.size > 0);

  const savedFiles: {
    name: string;
    key: string;
    mimeType: string;
    sizeBytes: number;
  }[] = [];

  if (rawFiles.length > 0) {
    const uploadDir = path.join(process.cwd(), "public", "uploads", "tasks");
    await mkdir(uploadDir, { recursive: true });
    for (const file of rawFiles) {
      const mimeType = file.type || "application/octet-stream";
      validateUploadMeta(mimeType, file.size);
      const ext = sanitizeUploadExtension(file.name, mimeType);
      const safeKey = `${randomUUID()}${ext}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      await writeFile(path.join(uploadDir, safeKey), buffer);
      savedFiles.push({
        name: file.name,
        key: safeKey,
        mimeType,
        sizeBytes: file.size,
      });
    }
  }

  const folder = parsed.attachmentFolder || "docs";

  await db.$transaction(async (tx) => {
    const task = await tx.task.create({
      data: {
        title: parsed.title,
        description: parsed.description ?? null,
        type: parsed.type as TaskType,
        priority: parsed.priority as Priority,
        clientId: parsed.clientId ?? null,
        projectId: parsed.projectId ?? null,
        groupName: parsed.groupName ?? null,
        createdById: user.id,
        status: isAssigned ? "ASSIGNED" : "DRAFT",
        assigneeId: isAssigned ? parsed.assigneeId! : null,
        reviewerId: isAssigned ? parsed.reviewerId! : null,
        dueAt: isAssigned ? dueDate : null,
        originalDueAt: isAssigned ? dueDate : null,
      },
    });

    for (const f of savedFiles) {
      const doc = await tx.document.create({
        data: {
          clientId: parsed.clientId ?? null,
          taskId: task.id,
          name: f.name,
          folder,
          externalUrl: `/uploads/tasks/${f.key}`,
          visibility: "TEAM",
        },
      });
      await tx.documentVersion.create({
        data: {
          documentId: doc.id,
          versionNo: 1,
          storageKey: f.key,
          mimeType: f.mimeType,
          sizeBytes: f.sizeBytes,
          uploadedById: user.id,
        },
      });
    }

    await tx.taskEvent.create({
      data: {
        taskId: task.id,
        actorId: user.id,
        action: isAssigned ? "ASSIGNED" : "CREATED",
        toValue: isAssigned ? "ASSIGNED" : "DRAFT",
      },
    });

    if (isAssigned && parsed.assigneeId && parsed.assigneeId !== user.id) {
      await tx.notification.create({
        data: {
          userId: parsed.assigneeId,
          type: "TASK_ASSIGNED",
          title: `${user.name} assigned you a task: ${parsed.title}`,
          link: `/tasks/${task.id}`,
          dedupeKey: `task_assigned_${task.id}_${parsed.assigneeId}`,
        },
      });
    }

    if (
      isAssigned &&
      parsed.reviewerId &&
      parsed.reviewerId !== user.id &&
      parsed.reviewerId !== parsed.assigneeId
    ) {
      await tx.notification.create({
        data: {
          userId: parsed.reviewerId,
          type: "TASK_REVIEW_ASSIGNED",
          title: `You are reviewer for: ${parsed.title}`,
          link: `/tasks/${task.id}`,
          dedupeKey: `task_reviewer_${task.id}_${parsed.reviewerId}`,
        },
      });
    }
  });

  redirect("/tasks");
}
