import { AppShell } from "@/components/app-shell";
import {
  SocialCalendarView,
  type SocialTaskItem,
} from "@/components/social-calendar/social-calendar-view";
import { isSocialOrManagement } from "@/lib/smm";
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import {
  cancelSocialTaskAction,
  createBulkSocialTasksAction,
  quickAddSocialTaskAction,
  scheduleSocialPostAction,
  updatePostApprovalAction,
  updateSocialSheetRowAction,
} from "./actions";

export default async function SocialCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{
    clientId?: string;
    month?: string;
    view?: string;
    builder?: string;
  }>;
}) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const sp = await searchParams;

  const isSmmOrMgmt = isSocialOrManagement({
    role,
    jobTitle: user.jobTitle,
  });
  const canApprove =
    role === "ceo" ||
    role === "manager" ||
    role === "team_lead" ||
    isSmmOrMgmt;

  const socialTypes = ["POST", "REEL", "EDIT", "SHOOT"] as (
    | "POST"
    | "REEL"
    | "EDIT"
    | "SHOOT"
  )[];

  const taskWhere = isSmmOrMgmt
    ? {
        type: { in: socialTypes },
        dueAt: { not: null },
        status: { not: "CANCELLED" as const },
      }
    : {
        type: { in: socialTypes },
        dueAt: { not: null },
        status: { not: "CANCELLED" as const },
        OR: [{ assigneeId: user.id }, { createdById: user.id }],
      };

  const [socialTasks, clients, users] = await Promise.all([
    db.task.findMany({
      where: taskWhere,
      include: {
        client: { select: { company: true } },
        assignee: { select: { id: true, name: true, jobTitle: true } },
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
      orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
    }),
    db.client.findMany({
      where: isSmmOrMgmt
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
      select: { id: true, name: true, jobTitle: true, role: true },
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
      priority: t.priority,
      platform: t.platform ?? null,
      caption: t.caption ?? null,
      description: t.description ?? null,
      groupName: t.groupName ?? null,
      postApprovalStatus: t.postApprovalStatus ?? "POST_TASK",
      mediaUrl: t.documents[0]?.externalUrl ?? null,
      mediaMime: t.documents[0]?.versions[0]?.mimeType ?? null,
      dueAt: t.dueAt!.toISOString(),
      clientId: t.clientId,
      clientName: t.client?.company ?? null,
      assigneeId: t.assignee?.id ?? t.assigneeId,
      assigneeName: t.assignee?.name ?? null,
      assigneeJobTitle: t.assignee?.jobTitle ?? null,
    }));

  const validClientId =
    sp.clientId && clients.some((c) => c.id === sp.clientId)
      ? sp.clientId
      : "ALL";
  const initialViewMode: "calendar" | "sheet" | "planner" =
    sp.view === "sheet" || sp.view === "planner" || sp.view === "calendar"
      ? sp.view
      : "calendar";

  return (
    <AppShell role={role} userName={user.name}>
      <SocialCalendarView
        tasks={serializedTasks}
        clients={clients}
        users={users}
        currentUserId={user.id}
        canApprove={canApprove}
        canManageSheet={isSmmOrMgmt}
        initialClientId={validClientId}
        initialMonthKey={sp.month}
        initialViewMode={initialViewMode}
        initialOpenBuilder={sp.builder === "1" && isSmmOrMgmt}
        scheduleAction={scheduleSocialPostAction}
        updateApprovalAction={updatePostApprovalAction}
        quickAddAction={quickAddSocialTaskAction}
        bulkCreateAction={createBulkSocialTasksAction}
        updateRowAction={updateSocialSheetRowAction}
        cancelRowAction={cancelSocialTaskAction}
      />
    </AppShell>
  );
}
