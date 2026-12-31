"use server";

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/server/db";
import {
  sanitizeUploadExtension,
  validateUploadMeta,
} from "@/server/documents/r2";
import { assertAllowed, type Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import { getMonthLabel, isSocialOrManagement } from "@/lib/smm";

const TYPE_ENUM = z.enum(["POST", "REEL", "EDIT", "SHOOT"]);
const PRIORITY_ENUM = z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]);
const STAGE_ENUM = z.enum([
  "POST_TASK",
  "EDITING",
  "REVIEW",
  "REVISION",
  "DRAFT",
  "PENDING_APPROVAL",
  "CHANGES_REQUESTED",
  "APPROVED",
  "PUBLISHED",
]);
const ALLOWED_PLATFORMS = new Set([
  "Instagram",
  "Facebook",
  "TikTok",
  "LinkedIn",
  "YouTube",
  "X",
]);

function sanitizePlatform(raw: string | null | undefined): string | null {
  const val = (raw ?? "").trim();
  return ALLOWED_PLATFORMS.has(val) ? val : null;
}

function parseDueAtDate(dateOrIso: string): Date {
  const s = dateOrIso.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return new Date(`${s}T10:00:00.000Z`);
  }
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) {
    throw new Error("Invalid schedule date");
  }
  return d;
}

function isManagementRole(role: Role): boolean {
  return role === "ceo" || role === "manager" || role === "team_lead";
}

function canApproveStage(stage: string, role: Role, isSmm: boolean): boolean {
  if (stage !== "APPROVED" && stage !== "PUBLISHED") return true;
  return isManagementRole(role) || isSmm;
}

async function resolveReviewerId(
  actorId: string,
  assigneeId: string | null,
): Promise<string | null> {
  if (!assigneeId) return null;
  if (assigneeId !== actorId) return actorId;
  const other = await db.user.findFirst({
    where: { id: { not: assigneeId }, banned: false },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  return other?.id ?? null;
}

function revalidateSocialViews(taskId?: string) {
  revalidatePath("/social-calendar");
  revalidatePath("/smm");
  revalidatePath("/calendar");
  revalidatePath("/tasks");
  revalidatePath("/tasks/my-tasks");
  if (taskId) revalidatePath(`/tasks/${taskId}`);
}

export async function scheduleSocialPostAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const isSmm = isSocialOrManagement({ role, jobTitle: user.jobTitle });

  const title = String(formData.get("title") ?? "").trim();
  const typeParsed = TYPE_ENUM.safeParse(String(formData.get("type") ?? "POST"));
  const type = typeParsed.success ? typeParsed.data : "POST";
  const platform = sanitizePlatform(String(formData.get("platform") ?? ""));
  const caption = String(formData.get("caption") ?? "").trim() || null;
  const description = String(formData.get("description") ?? "").trim() || null;
  const priorityParsed = PRIORITY_ENUM.safeParse(
    String(formData.get("priority") ?? "NORMAL"),
  );
  const priority = priorityParsed.success ? priorityParsed.data : "NORMAL";
  const stageParsed = STAGE_ENUM.safeParse(
    String(formData.get("postApprovalStatus") ?? "POST_TASK"),
  );
  let postApprovalStatus = stageParsed.success ? stageParsed.data : "POST_TASK";
  if (!canApproveStage(postApprovalStatus, role, isSmm)) {
    postApprovalStatus = "PENDING_APPROVAL";
  }

  const clientId = String(formData.get("clientId") ?? "").trim() || null;
  const rawAssigneeId = String(formData.get("assigneeId") ?? "").trim() || null;
  const assigneeId = rawAssigneeId || (isSmm ? null : user.id);
  const dueAtStr = String(formData.get("dueAt") ?? "").trim();
  const groupName = String(formData.get("groupName") ?? "").trim() || null;
  const mediaFile = formData.get("mediaFile");

  if (!title || !dueAtStr) {
    throw new Error("Title and schedule date are required");
  }

  const dueAt = parseDueAtDate(dueAtStr);
  const resolvedGroup =
    groupName ?? getMonthLabel(dueAt.getUTCFullYear(), dueAt.getUTCMonth());
  const reviewerId = await resolveReviewerId(user.id, assigneeId);
  const canAssign = Boolean(assigneeId && reviewerId && reviewerId !== assigneeId);

  let mediaUrl: string | null = null;
  let mediaMime = "application/octet-stream";
  let mediaSize = 0;
  let mediaKey = "";
  let mediaName = "";

  if (mediaFile instanceof File && mediaFile.size > 0) {
    mediaMime = mediaFile.type || "application/octet-stream";
    validateUploadMeta(mediaMime, mediaFile.size);
    const ext = sanitizeUploadExtension(mediaFile.name, mediaMime);
    mediaKey = `${randomUUID()}${ext}`;
    mediaName = mediaFile.name;
    mediaSize = mediaFile.size;
    const uploadDir = path.join(process.cwd(), "public", "uploads", "social");
    await mkdir(uploadDir, { recursive: true });
    const buffer = Buffer.from(await mediaFile.arrayBuffer());
    await writeFile(path.join(uploadDir, mediaKey), buffer);
    mediaUrl = `/uploads/social/${mediaKey}`;
  }

  await db.$transaction(async (tx) => {
    const task = await tx.task.create({
      data: {
        title,
        type,
        platform,
        caption,
        description,
        priority,
        postApprovalStatus,
        clientId,
        groupName: resolvedGroup,
        createdById: user.id,
        status: canAssign ? "ASSIGNED" : "DRAFT",
        assigneeId: canAssign ? assigneeId : null,
        reviewerId: canAssign ? reviewerId : null,
        dueAt,
        originalDueAt: dueAt,
      },
    });

    if (mediaUrl) {
      const doc = await tx.document.create({
        data: {
          clientId,
          taskId: task.id,
          name: mediaName,
          folder: "media",
          externalUrl: mediaUrl,
          visibility: "TEAM",
        },
      });
      await tx.documentVersion.create({
        data: {
          documentId: doc.id,
          versionNo: 1,
          storageKey: mediaKey,
          mimeType: mediaMime,
          sizeBytes: mediaSize,
          uploadedById: user.id,
        },
      });
    }

    await tx.taskEvent.create({
      data: {
        taskId: task.id,
        actorId: user.id,
        action: "SOCIAL_SCHEDULED",
        toValue: `${platform ?? type} (${postApprovalStatus})`,
      },
    });

    if (canAssign && assigneeId && assigneeId !== user.id) {
      await tx.notification.create({
        data: {
          userId: assigneeId,
          type: "TASK_ASSIGNED",
          title: `Social task assigned: ${title}`,
          link: `/tasks/${task.id}`,
          dedupeKey: `social_assign_${task.id}_${Date.now()}`,
        },
      });
    }
  });

  revalidateSocialViews();
}

const quickTaskInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  type: TYPE_ENUM.default("POST"),
  platform: z.string().trim().nullable().optional(),
  clientId: z.string().trim().nullable().optional(),
  assigneeId: z.string().trim().nullable().optional(),
  dueDate: z.string().trim().min(8), // YYYY-MM-DD or ISO datetime
  priority: PRIORITY_ENUM.default("NORMAL"),
  postApprovalStatus: STAGE_ENUM.default("POST_TASK"),
  description: z.string().trim().max(2000).nullable().optional(),
  caption: z.string().trim().max(4000).nullable().optional(),
  groupName: z.string().trim().max(120).nullable().optional(),
});

export type QuickSocialTaskInput = z.input<typeof quickTaskInputSchema>;

export async function quickAddSocialTaskAction(rawInput: QuickSocialTaskInput) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const isSmm = isSocialOrManagement({ role, jobTitle: user.jobTitle });
  assertAllowed(
    isSmm || Boolean(rawInput.assigneeId === user.id) || !rawInput.assigneeId,
    "Only Social Media Manager or management can assign tasks to others",
  );

  const input = quickTaskInputSchema.parse(rawInput);
  const dueAt = parseDueAtDate(input.dueDate);
  const platform = sanitizePlatform(input.platform);
  const clientId = input.clientId || null;
  const assigneeId = input.assigneeId || null;
  const reviewerId = await resolveReviewerId(user.id, assigneeId);
  const canAssign = Boolean(assigneeId && reviewerId && reviewerId !== assigneeId);
  const stage = canApproveStage(input.postApprovalStatus, role, isSmm)
    ? input.postApprovalStatus
    : "POST_TASK";
  const groupName =
    input.groupName || getMonthLabel(dueAt.getUTCFullYear(), dueAt.getUTCMonth());

  const created = await db.$transaction(async (tx) => {
    const task = await tx.task.create({
      data: {
        title: input.title,
        type: input.type,
        platform,
        clientId,
        groupName,
        priority: input.priority,
        postApprovalStatus: stage,
        description: input.description || null,
        caption: input.caption || null,
        createdById: user.id,
        status: canAssign ? "ASSIGNED" : "DRAFT",
        assigneeId: canAssign ? assigneeId : null,
        reviewerId: canAssign ? reviewerId : null,
        dueAt,
        originalDueAt: dueAt,
      },
      include: {
        client: { select: { company: true } },
        assignee: { select: { id: true, name: true, jobTitle: true } },
      },
    });

    await tx.taskEvent.create({
      data: {
        taskId: task.id,
        actorId: user.id,
        action: "SOCIAL_SHEET_ADDED",
        toValue: `${platform ?? input.type} (${stage})`,
      },
    });

    if (canAssign && assigneeId && assigneeId !== user.id) {
      await tx.notification.create({
        data: {
          userId: assigneeId,
          type: "TASK_ASSIGNED",
          title: `New ${input.type.toLowerCase()} task: ${input.title}`,
          link: `/tasks/${task.id}`,
          dedupeKey: `social_quick_${task.id}_${Date.now()}`,
        },
      });
    }

    return task;
  });

  revalidateSocialViews(created.id);
  return {
    id: created.id,
    title: created.title,
    type: created.type,
    status: created.status,
    priority: created.priority,
    platform: created.platform,
    caption: created.caption,
    description: created.description,
    groupName: created.groupName,
    postApprovalStatus: created.postApprovalStatus ?? "POST_TASK",
    mediaUrl: null,
    mediaMime: null,
    dueAt: created.dueAt!.toISOString(),
    clientId: created.clientId,
    clientName: created.client?.company ?? null,
    assigneeId: created.assigneeId,
    assigneeName: created.assignee?.name ?? null,
    assigneeJobTitle: created.assignee?.jobTitle ?? null,
  };
}

const bulkTaskInputSchema = z.object({
  clientId: z.string().trim().nullable().optional(),
  groupName: z.string().trim().max(120).optional(),
  defaultTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .default("10:00"),
  rows: z.array(quickTaskInputSchema).min(1).max(62),
});

export async function createBulkSocialTasksAction(
  rawInput: z.input<typeof bulkTaskInputSchema>,
) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const isSmm = isSocialOrManagement({ role, jobTitle: user.jobTitle });
  assertAllowed(
    isSmm,
    "Only Social Media Manager, Team Lead, Manager, or CEO can bulk-create calendar tasks",
  );

  const input = bulkTaskInputSchema.parse(rawInput);
  const fallbackReviewer = await db.user.findFirst({
    where: { id: { not: user.id }, banned: false },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });

  const assigneeCounts = new Map<string, number>();

  const createdIds = await db.$transaction(async (tx) => {
    const ids: string[] = [];
    for (const row of input.rows) {
      const dateStr = row.dueDate.slice(0, 10);
      const dueAt = /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
        ? new Date(`${dateStr}T${input.defaultTime}:00.000Z`)
        : parseDueAtDate(row.dueDate);
      const clientId = row.clientId ?? input.clientId ?? null;
      const assigneeId = row.assigneeId || null;
      const reviewerId = assigneeId
        ? assigneeId === user.id
          ? fallbackReviewer?.id ?? null
          : user.id
        : null;
      const canAssign = Boolean(
        assigneeId && reviewerId && reviewerId !== assigneeId,
      );
      const stage = canApproveStage(row.postApprovalStatus, role, isSmm)
        ? row.postApprovalStatus
        : "POST_TASK";
      const groupName =
        row.groupName ||
        input.groupName ||
        getMonthLabel(dueAt.getUTCFullYear(), dueAt.getUTCMonth());

      const task = await tx.task.create({
        data: {
          title: row.title,
          type: row.type,
          platform: sanitizePlatform(row.platform),
          clientId,
          groupName,
          priority: row.priority,
          postApprovalStatus: stage,
          description: row.description || null,
          caption: row.caption || null,
          createdById: user.id,
          status: canAssign ? "ASSIGNED" : "DRAFT",
          assigneeId: canAssign ? assigneeId : null,
          reviewerId: canAssign ? reviewerId : null,
          dueAt,
          originalDueAt: dueAt,
        },
        select: { id: true },
      });

      await tx.taskEvent.create({
        data: {
          taskId: task.id,
          actorId: user.id,
          action: "SOCIAL_CALENDAR_BULK_CREATED",
          toValue: `${groupName} (${row.type})`,
        },
      });

      if (canAssign && assigneeId && assigneeId !== user.id) {
        assigneeCounts.set(assigneeId, (assigneeCounts.get(assigneeId) ?? 0) + 1);
      }
      ids.push(task.id);
    }

    // Send ONE clean summary notification per assignee
    for (const [assigneeId, count] of assigneeCounts.entries()) {
      await tx.notification.create({
        data: {
          userId: assigneeId,
          type: "TASK_ASSIGNED",
          title: `${user.name} added ${count} new task${count === 1 ? "" : "s"} to your sheet${input.groupName ? ` (${input.groupName})` : ""}`,
          link: "/tasks/my-tasks",
          dedupeKey: `social_bulk_${assigneeId}_${Date.now()}_${count}`,
        },
      });
    }

    return ids;
  });

  revalidateSocialViews();
  return { count: createdIds.length };
}

const updateRowSchema = z.object({
  taskId: z.string().min(1),
  title: z.string().trim().min(1).max(200).optional(),
  type: TYPE_ENUM.optional(),
  platform: z.string().trim().nullable().optional(),
  clientId: z.string().trim().nullable().optional(),
  assigneeId: z.string().trim().nullable().optional(),
  dueDate: z.string().trim().optional(),
  priority: PRIORITY_ENUM.optional(),
  postApprovalStatus: z
    .string()
    .refine((v) => STAGE_ENUM.safeParse(v).success, "Invalid stage")
    .optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  caption: z.string().trim().max(4000).nullable().optional(),
});

export async function updateSocialSheetRowAction(
  rawInput: z.input<typeof updateRowSchema>,
) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const isSmm = isSocialOrManagement({ role, jobTitle: user.jobTitle });
  const input = updateRowSchema.parse(rawInput);

  const existing = await db.task.findUniqueOrThrow({
    where: { id: input.taskId },
    select: {
      id: true,
      title: true,
      status: true,
      assigneeId: true,
      reviewerId: true,
      createdById: true,
      dueAt: true,
      originalDueAt: true,
      version: true,
    },
  });

  assertAllowed(
    isSmm ||
      existing.assigneeId === user.id ||
      existing.createdById === user.id,
    "Not allowed to edit this row",
  );

  if (existing.status === "LOCKED") {
    throw new Error("Locked tasks cannot be edited from the sheet");
  }

  if (input.postApprovalStatus) {
    assertAllowed(
      canApproveStage(input.postApprovalStatus, role, isSmm),
      "Only CEO, Manager, Team Lead, or Social Media Manager can approve or publish posts",
    );
    if (
      (input.postApprovalStatus === "APPROVED" ||
        input.postApprovalStatus === "PUBLISHED") &&
      existing.assigneeId === user.id &&
      !isManagementRole(role)
    ) {
      throw new Error("You cannot self-approve a task assigned to you");
    }
  }

  const nextAssigneeId =
    input.assigneeId !== undefined
      ? input.assigneeId || null
      : existing.assigneeId;

  let nextDueAt = existing.dueAt;
  if (input.dueDate !== undefined && input.dueDate.trim() !== "") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate.trim())) {
      const [y, m, d] = input.dueDate.trim().split("-").map(Number);
      const hh = existing.dueAt?.getUTCHours() ?? 10;
      const mm = existing.dueAt?.getUTCMinutes() ?? 0;
      nextDueAt = new Date(Date.UTC(y, m - 1, d, hh, mm, 0));
    } else {
      nextDueAt = parseDueAtDate(input.dueDate);
    }
  }

  const nextReviewerId =
    nextAssigneeId === null
      ? null
      : existing.reviewerId && existing.reviewerId !== nextAssigneeId
        ? existing.reviewerId
        : await resolveReviewerId(user.id, nextAssigneeId);

  const hasValidOwner = Boolean(
    nextAssigneeId &&
      nextReviewerId &&
      nextReviewerId !== nextAssigneeId &&
      nextDueAt,
  );

  const nextStatus =
    nextAssigneeId === null
      ? existing.status === "CANCELLED"
        ? "CANCELLED"
        : "DRAFT"
      : existing.status === "DRAFT" && hasValidOwner
        ? "ASSIGNED"
        : existing.status;

  await db.$transaction(async (tx) => {
    await tx.task.update({
      where: { id: existing.id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.type !== undefined ? { type: input.type } : {}),
        ...(input.platform !== undefined
          ? { platform: sanitizePlatform(input.platform) }
          : {}),
        ...(input.clientId !== undefined
          ? { clientId: input.clientId || null }
          : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.postApprovalStatus !== undefined
          ? { postApprovalStatus: input.postApprovalStatus }
          : {}),
        ...(input.description !== undefined
          ? { description: input.description || null }
          : {}),
        ...(input.caption !== undefined
          ? { caption: input.caption || null }
          : {}),
        ...(input.dueDate !== undefined && nextDueAt
          ? {
              dueAt: nextDueAt,
              originalDueAt: existing.originalDueAt ?? nextDueAt,
            }
          : {}),
        ...(input.assigneeId !== undefined
          ? {
              assigneeId: hasValidOwner ? nextAssigneeId : null,
              reviewerId: hasValidOwner ? nextReviewerId : null,
              status: nextStatus,
            }
          : {}),
        version: { increment: 1 },
      },
    });

    await tx.taskEvent.create({
      data: {
        taskId: existing.id,
        actorId: user.id,
        action: "SOCIAL_SHEET_UPDATED",
        toValue:
          input.postApprovalStatus ??
          input.title ??
          input.dueDate ??
          input.assigneeId ??
          "updated",
      },
    });

    if (
      input.assigneeId !== undefined &&
      hasValidOwner &&
      nextAssigneeId &&
      nextAssigneeId !== existing.assigneeId &&
      nextAssigneeId !== user.id
    ) {
      await tx.notification.create({
        data: {
          userId: nextAssigneeId,
          type: "TASK_ASSIGNED",
          title: `Social task assigned: ${input.title ?? existing.title}`,
          link: `/tasks/${existing.id}`,
          dedupeKey: `social_reassign_${existing.id}_${nextAssigneeId}_${Date.now()}`,
        },
      });
    }
  });

  revalidateSocialViews(existing.id);
}

export async function cancelSocialTaskAction(taskId: string) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const isSmm = isSocialOrManagement({ role, jobTitle: user.jobTitle });
  assertAllowed(isSmm, "Only Social Media Manager or management can remove rows");
  if (!taskId) return;

  await db.$transaction(async (tx) => {
    await tx.task.update({
      where: { id: taskId },
      data: { status: "CANCELLED", version: { increment: 1 } },
    });
    await tx.taskEvent.create({
      data: {
        taskId,
        actorId: user.id,
        action: "SMM_SHEET_REMOVED",
        toValue: "CANCELLED",
      },
    });
  });

  revalidateSocialViews(taskId);
}

export async function updatePostApprovalAction(formData: FormData) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const isSmm = isSocialOrManagement({ role, jobTitle: user.jobTitle });
  const taskId = String(formData.get("taskId") ?? "").trim();
  const nextStatusRaw = String(formData.get("postApprovalStatus") ?? "").trim();
  const parsed = STAGE_ENUM.safeParse(nextStatusRaw);

  if (!taskId || !parsed.success) return;
  const nextStatus = parsed.data;

  assertAllowed(
    canApproveStage(nextStatus, role, isSmm),
    "Only CEO, Manager, Team Lead, or Social Media Manager can approve or publish posts",
  );

  await db.$transaction(async (tx) => {
    const task = await tx.task.findUniqueOrThrow({
      where: { id: taskId },
      select: { assigneeId: true },
    });
    if (
      (nextStatus === "APPROVED" || nextStatus === "PUBLISHED") &&
      task.assigneeId === user.id &&
      !isManagementRole(role)
    ) {
      throw new Error("You cannot self-approve a task assigned to you");
    }

    await tx.task.update({
      where: { id: taskId },
      data: { postApprovalStatus: nextStatus, version: { increment: 1 } },
    });
    await tx.taskEvent.create({
      data: {
        taskId,
        actorId: user.id,
        action: "POST_APPROVAL_UPDATED",
        toValue: nextStatus,
      },
    });
  });

  revalidateSocialViews(taskId);
}
