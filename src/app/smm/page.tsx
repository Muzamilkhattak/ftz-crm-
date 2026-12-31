import { revalidatePath } from "next/cache";
import Link from "next/link";
import {
  FaBriefcase,
  FaCalendarDays,
  FaCalendarPlus,
  FaCheck,
  FaClock,
  FaShareNodes,
  FaTable,
} from "react-icons/fa6";
import { AppShell } from "@/components/app-shell";
import {
  SmmPipelineBoard,
  type SmmPipelineTask,
} from "@/components/smm/smm-pipeline";
import { isSocialOrManagement } from "@/lib/smm";
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

const ALLOWED_STAGES = new Set([
  "POST_TASK",
  "EDITING",
  "REVIEW",
  "REVISION",
  "APPROVED",
]);

async function moveSmmStageAction(input: { taskId: string; stage: string }) {
  "use server";
  const { user } = await requireUser();
  const role = user.role as Role;
  const isSmmOrMgmt = isSocialOrManagement({ role, jobTitle: user.jobTitle });
  const { taskId, stage } = input;
  if (!taskId || !ALLOWED_STAGES.has(stage)) {
    throw new Error("Invalid stage");
  }

  await db.$transaction(async (tx) => {
    const task = await tx.task.findUniqueOrThrow({
      where: { id: taskId },
      select: { title: true, assigneeId: true, reviewerId: true, createdById: true },
    });

    const isParticipant =
      task.assigneeId === user.id ||
      task.reviewerId === user.id ||
      task.createdById === user.id;

    if (!isSmmOrMgmt && !isParticipant) {
      throw new Error("Not authorized to move this post stage");
    }

    if (
      stage === "APPROVED" &&
      task.assigneeId === user.id &&
      role !== "ceo" &&
      role !== "manager"
    ) {
      throw new Error("You cannot self-approve a post assigned to you");
    }

    await tx.task.update({
      where: { id: taskId },
      data: {
        postApprovalStatus: stage,
        version: { increment: 1 },
      },
    });

    await tx.taskEvent.create({
      data: {
        taskId,
        actorId: user.id,
        action: "SMM_STAGE_UPDATED",
        toValue: stage,
      },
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
          type: "SMM_STAGE_UPDATED",
          title: `Post moved to ${stage.replaceAll("_", " ")}: ${task.title}`,
          link: `/tasks/${taskId}`,
          dedupeKey: `smm_stage_${taskId}_${stage}_${recipientId}_${Date.now()}`,
        },
      });
    }
  });

  revalidatePath("/smm");
  revalidatePath("/social-calendar");
  revalidatePath(`/tasks/${taskId}`);
}

export default async function SmmDashboardPage() {
  const { user } = await requireUser();
  const role = user.role as Role;
  const isManagement = isSocialOrManagement({ role, jobTitle: user.jobTitle });
  const canOpenClientOverview =
    role === "ceo" || role === "manager" || role === "team_lead";

  const socialTypes = ["POST", "REEL", "EDIT", "SHOOT"] as (
    | "POST"
    | "REEL"
    | "EDIT"
    | "SHOOT"
  )[];

  const [assignedClients, tasks] = await Promise.all([
    db.client.findMany({
      where: isManagement
        ? { deletedAt: null }
        : {
            deletedAt: null,
            tasks: {
              some: {
                OR: [{ assigneeId: user.id }, { createdById: user.id }],
              },
            },
          },
      select: {
        id: true,
        company: true,
        status: true,
        services: true,
        industry: true,
        documents: {
          where: {
            name: "Client Logo",
            folder: { in: ["assets", "Brand Assets"] },
            deletedAt: null,
            externalUrl: { not: null },
          },
          select: { externalUrl: true },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { company: "asc" },
    }),
    db.task.findMany({
      where: {
        type: { in: socialTypes },
        status: { not: "CANCELLED" },
        ...(isManagement
          ? {}
          : { OR: [{ assigneeId: user.id }, { createdById: user.id }] }),
      },
      include: {
        client: { select: { company: true } },
        assignee: { select: { name: true } },
        _count: { select: { comments: true } },
      },
      orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
      take: 120,
    }),
  ]);

  const scheduledCount = tasks.filter((t) => t.dueAt !== null).length;
  const reviewCount = tasks.filter(
    (t) =>
      t.postApprovalStatus === "REVIEW" ||
      t.postApprovalStatus === "PENDING_APPROVAL",
  ).length;
  const approvedCount = tasks.filter(
    (t) =>
      t.postApprovalStatus === "APPROVED" ||
      t.postApprovalStatus === "PUBLISHED" ||
      t.postApprovalStatus === "COMPLETED",
  ).length;

  const pipelineTasks: SmmPipelineTask[] = tasks.map((t) => ({
    id: t.id,
    title: t.title,
    type: t.type,
    platform: t.platform ?? null,
    clientName: t.client?.company ?? null,
    assigneeName: t.assignee?.name ?? null,
    dueAt: t.dueAt ? t.dueAt.toISOString() : null,
    stage: t.postApprovalStatus ?? "POST_TASK",
    commentCount: t._count.comments,
  }));

  return (
    <AppShell role={role} userName={user.name}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-3 text-3xl font-bold text-slate-900 dark:text-white">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md">
                <FaShareNodes className="h-5 w-5" />
              </span>
              Social Media Manager Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Pipeline: Post Task → Editing Phase → Review → Revision → Approved / Completed
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/social-calendar?view=sheet"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800 shadow-sm hover:border-blue-300 hover:bg-blue-50"
            >
              <FaTable className="h-4 w-4 text-blue-600" />
              Daily Task Sheet
            </Link>
            <Link
              href="/social-calendar?view=calendar&builder=1"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white shadow-md hover:bg-blue-700"
            >
              <FaCalendarPlus className="h-4 w-4" />
              Build Monthly Calendar
            </Link>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <FaBriefcase className="h-3.5 w-3.5 text-blue-600" />
              Assigned Clients
            </div>
            <div className="mt-2 text-3xl font-bold tabular-nums text-slate-900">
              {assignedClients.length}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <FaCalendarDays className="h-3.5 w-3.5 text-purple-600" />
              Scheduled Posts
            </div>
            <div className="mt-2 text-3xl font-bold tabular-nums text-slate-900">
              {scheduledCount}
            </div>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-700">
              <FaClock className="h-3.5 w-3.5" />
              In Review
            </div>
            <div className="mt-2 text-3xl font-bold tabular-nums text-amber-700">
              {reviewCount}
            </div>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
              <FaCheck className="h-3.5 w-3.5" />
              Approved / Completed
            </div>
            <div className="mt-2 text-3xl font-bold tabular-nums text-emerald-700">
              {approvedCount}
            </div>
          </div>
        </div>

        {/* 5-Stage Drag & Drop Content Pipeline */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">
            Content Workflow Pipeline
          </h2>
          <SmmPipelineBoard
            initialTasks={pipelineTasks}
            moveAction={moveSmmStageAction}
          />
        </section>

        {/* Assigned Clients */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">
            Assigned Clients ({assignedClients.length})
          </h2>
          {assignedClients.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No clients assigned yet.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {assignedClients.map((c) => {
                const logoUrl = c.documents[0]?.externalUrl ?? null;
                return (
                  <div
                    key={c.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:border-blue-300 hover:shadow-md"
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-1.5">
                        {logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={logoUrl}
                            alt={`${c.company} logo`}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <span className="text-lg font-bold text-blue-600">
                            {c.company.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-bold text-slate-900">
                          {c.company}
                        </div>
                        <div className="text-xs text-slate-500">
                          {c.industry ?? c.status}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
                      <Link
                        href={`/social-calendar?clientId=${c.id}&view=calendar`}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
                      >
                        <FaCalendarDays className="h-3 w-3" />
                        Calendar
                      </Link>
                      <Link
                        href={`/social-calendar?clientId=${c.id}&view=sheet`}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                      >
                        <FaTable className="h-3 w-3" />
                        Task Sheet
                      </Link>
                      <Link
                        href={`/social-calendar?clientId=${c.id}&view=calendar&builder=1`}
                        className="inline-flex items-center gap-1 rounded-lg bg-purple-50 px-2.5 py-1.5 text-[11px] font-bold text-purple-700 hover:bg-purple-100"
                      >
                        <FaCalendarPlus className="h-3 w-3" />
                        Build Month
                      </Link>
                      {canOpenClientOverview && (
                        <Link
                          href={`/clients/${c.id}`}
                          className="ml-auto text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:underline"
                        >
                          Client →
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
