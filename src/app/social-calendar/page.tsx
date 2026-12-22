import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { AppShell } from "@/components/app-shell";
import {
  SocialCalendarView,
  type SocialTaskItem,
} from "@/components/social-calendar/social-calendar-view";
import { db } from "@/server/db";
import { validateUploadMeta } from "@/server/documents/r2";
import { assertAllowed, type Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

const ALLOWED_TYPES = new Set(["POST", "REEL", "EDIT", "SHOOT"]);
const ALLOWED_PLATFORMS = new Set([
  "Instagram",
  "Facebook",
  "TikTok",
  "LinkedIn",
  "YouTube",
  "X",
]);
const ALLOWED_APPROVALS = new Set([
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "CHANGES_REQUESTED",
  "PUBLISHED",
]);

async function scheduleSocialPostAction(formData: FormData) {
  "use server";
  const { user } = await requireUser();
  const title = String(formData.get("title") ?? "").trim();
  const rawType = String(formData.get("type") ?? "POST");
  const type = ALLOWED_TYPES.has(rawType)
    ? (rawType as "POST" | "REEL" | "EDIT" | "SHOOT")
    : "POST";
  const rawPlatform = String(formData.get("platform") ?? "").trim();
  const platform = ALLOWED_PLATFORMS.has(rawPlatform) ? rawPlatform : null;
  const caption = String(formData.get("caption") ?? "").trim() || null;
  const rawApproval = String(formData.get("postApprovalStatus") ?? "DRAFT");
  const postApprovalStatus = ALLOWED_APPROVALS.has(rawApproval)
    ? rawApproval
    : "DRAFT";
  const clientId = String(formData.get("clientId") ?? "").trim() || null;
  const assigneeId = String(formData.get("assigneeId") ?? "").trim() || user.id;
  const dueAtStr = String(formData.get("dueAt") ?? "");
  const mediaFile = formData.get("mediaFile");
  if (!title || !dueAtStr) return;

  const dueAt = new Date(dueAtStr);
  const reviewer =
    assigneeId === user.id
      ? await db.user.findFirst({
          where: { id: { not: assigneeId }, banned: false },
          select: { id: true },
        })
      : { id: user.id };

  const reviewerId = reviewer?.id ?? null;
  const canAssign = Boolean(reviewerId && reviewerId !== assigneeId);

  let mediaUrl: string | null = null;
  let mediaMime = "application/octet-stream";
  let mediaSize = 0;
  let mediaKey = "";
  let mediaName = "";

  if (mediaFile instanceof File && mediaFile.size > 0) {
    mediaMime = mediaFile.type || "application/octet-stream";
    validateUploadMeta(mediaMime, mediaFile.size);
    const ext = path.extname(mediaFile.name).toLowerCase();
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
        postApprovalStatus,
        clientId,
        createdById: user.id,
        status: canAssign ? "ASSIGNED" : "DRAFT",
        assigneeId: canAssign ? assigneeId : null,
        reviewerId: canAssign ? reviewerId : null,
        dueAt: canAssign ? dueAt : null,
        originalDueAt: canAssign ? dueAt : null,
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

    if (canAssign && assigneeId !== user.id) {
      await tx.notification.create({
        data: {
          userId: assigneeId,
          type: "TASK_ASSIGNED",
          title: `Social post assigned: ${title}`,
          link: `/tasks/${task.id}`,
          dedupeKey: `social_assign_${task.id}_${Date.now()}`,
        },
      });
    }
  });

  revalidatePath("/social-calendar");
  revalidatePath("/smm");
  revalidatePath("/calendar");
}

async function updatePostApprovalAction(formData: FormData) {
  "use server";
  const { user } = await requireUser();
  const role = user.role as Role;
  const taskId = String(formData.get("taskId") ?? "").trim();
  const nextStatus = String(formData.get("postApprovalStatus") ?? "").trim();

  if (!taskId || !ALLOWED_APPROVALS.has(nextStatus)) return;

  if (nextStatus === "APPROVED" || nextStatus === "PUBLISHED") {
    assertAllowed(
      role === "ceo" || role === "manager" || role === "team_lead",
      "Only CEO, Manager, or Team Lead can approve or publish posts",
    );
  }

  await db.$transaction(async (tx) => {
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

  revalidatePath("/social-calendar");
  revalidatePath("/smm");
}

export default async function SocialCalendarPage() {
  const { user } = await requireUser();
  const role = user.role as Role;
  const canApprove =
    role === "ceo" || role === "manager" || role === "team_lead";

  const ledTeams =
    role === "team_lead"
      ? await db.team.findMany({
          where: { leadId: user.id },
          select: { id: true },
        })
      : [];
  const ledTeamIds = ledTeams.map((t) => t.id);

  const taskWhere =
    role === "ceo" || role === "manager"
      ? { type: { in: ["POST", "REEL", "EDIT", "SHOOT"] as ("POST" | "REEL" | "EDIT" | "SHOOT")[] }, dueAt: { not: null } }
      : role === "team_lead"
        ? {
            type: { in: ["POST", "REEL", "EDIT", "SHOOT"] as ("POST" | "REEL" | "EDIT" | "SHOOT")[] },
            dueAt: { not: null },
            OR: [
              { assignee: { teamId: { in: ledTeamIds } } },
              { assigneeId: user.id },
              { createdById: user.id },
              { reviewerId: user.id },
            ],
          }
        : {
            type: { in: ["POST", "REEL", "EDIT", "SHOOT"] as ("POST" | "REEL" | "EDIT" | "SHOOT")[] },
            dueAt: { not: null },
            OR: [{ assigneeId: user.id }, { createdById: user.id }],
          };

  const [socialTasks, clients, users] = await Promise.all([
    db.task.findMany({
      where: taskWhere,
      include: {
        client: { select: { company: true } },
        assignee: { select: { name: true } },
        documents: {
          where: { deletedAt: null },
          take: 1,
          orderBy: { createdAt: "desc" },
          include: {
            versions: {
              take: 1,
              orderBy: { versionNo: "desc" },
              select: { mimeType: true },
            },
          },
        },
      },
      orderBy: { dueAt: "asc" },
    }),
    db.client.findMany({
      where:
        role === "ceo" || role === "manager"
          ? { deletedAt: null }
          : {
              deletedAt: null,
              tasks: {
                some: {
                  OR: [{ assigneeId: user.id }, { createdById: user.id }],
                },
              },
            },
      select: { id: true, company: true },
      orderBy: { company: "asc" },
    }),
    db.user.findMany({
      where: { banned: false },
      select: { id: true, name: true, jobTitle: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const serializedTasks: SocialTaskItem[] = socialTasks
    .filter((t) => t.dueAt !== null)
    .map((t) => ({
      id: t.id,
      title: t.title,
      type: t.type,
      status: t.status,
      platform: t.platform ?? null,
      caption: t.caption ?? null,
      postApprovalStatus: t.postApprovalStatus ?? "DRAFT",
      mediaUrl: t.documents[0]?.externalUrl ?? null,
      mediaMime: t.documents[0]?.versions[0]?.mimeType ?? null,
      dueAt: t.dueAt!.toISOString(),
      clientId: t.clientId,
      clientName: t.client?.company ?? null,
      assigneeName: t.assignee?.name ?? null,
    }));

  return (
    <AppShell role={role} userName={user.name}>
      <SocialCalendarView
        tasks={serializedTasks}
        clients={clients}
        users={users}
        currentUserId={user.id}
        canApprove={canApprove}
        scheduleAction={scheduleSocialPostAction}
        updateApprovalAction={updatePostApprovalAction}
      />
    </AppShell>
  );
}
