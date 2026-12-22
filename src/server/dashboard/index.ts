import { db } from "../db";
import type { Actor } from "../permissions";

export type WidgetData = {
  value: string | number;
  items?: { id: string; label: string; meta?: string; href: string }[];
};

export type DashboardDataMap = Record<string, WidgetData>;

export async function getDashboardData(actor: Actor): Promise<DashboardDataMap> {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setUTCHours(0, 0, 0, 0);
  const endOfToday = new Date(startOfToday);
  endOfToday.setUTCDate(endOfToday.getUTCDate() + 1);
  const endOfWeek = new Date(startOfToday);
  endOfWeek.setUTCDate(endOfWeek.getUTCDate() + 7);

  if (actor.role === "ceo") {
    const [
      lockedTasks,
      activeClients,
      proposals,
      openTasks,
      reviewedTasks,
      onTimeTasks,
    ] = await Promise.all([
      db.task.findMany({
        where: { status: "LOCKED" },
        select: { id: true, title: true },
        take: 5,
      }),
      db.client.count({ where: { status: "ACTIVE", deletedAt: null } }),
      db.proposal.count({ where: { status: { in: ["DRAFT", "SENT"] } } }),
      db.task.groupBy({
        by: ["assigneeId"],
        where: {
          assigneeId: { not: null },
          status: { notIn: ["DRAFT", "APPROVED", "CANCELLED"] },
        },
        _count: { _all: true },
      }),
      db.task.count({
        where: {
          status: { not: "DRAFT" },
          originalDueAt: { lt: now },
        },
      }),
      db.task.count({
        where: {
          status: { not: "DRAFT" },
          originalDueAt: { lt: now },
          firstSubmittedAt: { not: null },
        },
      }),
    ]);

    const onTimePct =
      reviewedTasks === 0
        ? "—"
        : `${Math.round((onTimeTasks / reviewedTasks) * 100)}%`;

    return {
      "agency-on-time": { value: onTimePct },
      "locked-tasks": {
        value: lockedTasks.length,
        items: lockedTasks.map((t) => ({
          id: t.id,
          label: t.title,
          href: `/tasks/${t.id}`,
        })),
      },
      workload: { value: `${openTasks.length} active assignees` },
      "proposal-pipeline": { value: `${proposals} open` },
      "active-clients": { value: activeClients },
    };
  }

  if (actor.role === "manager") {
    const [pendingReviews, lockedTasks, dueToday, activeClients, meetings] =
      await Promise.all([
        db.task.findMany({
          where: { status: "IN_REVIEW" },
          select: { id: true, title: true },
          take: 5,
        }),
        db.task.findMany({
          where: { status: "LOCKED" },
          select: { id: true, title: true },
          take: 5,
        }),
        db.task.findMany({
          where: {
            dueAt: { gte: startOfToday, lt: endOfToday },
            status: { notIn: ["APPROVED", "CANCELLED"] },
          },
          select: { id: true, title: true },
          take: 5,
        }),
        db.client.count({ where: { status: "ACTIVE", deletedAt: null } }),
        db.meeting.findMany({
          where: { startsAt: { gte: now } },
          select: { id: true, title: true, startsAt: true },
          orderBy: { startsAt: "asc" },
          take: 5,
        }),
      ]);

    return {
      "pending-approvals": {
        value: pendingReviews.length,
        items: pendingReviews.map((t) => ({
          id: t.id,
          label: t.title,
          href: "/approvals",
        })),
      },
      "locked-tasks": {
        value: lockedTasks.length,
        items: lockedTasks.map((t) => ({
          id: t.id,
          label: t.title,
          href: `/tasks/${t.id}`,
        })),
      },
      "due-today": {
        value: dueToday.length,
        items: dueToday.map((t) => ({
          id: t.id,
          label: t.title,
          href: `/tasks/${t.id}`,
        })),
      },
      "client-status": { value: `${activeClients} active` },
      meetings: {
        value: meetings.length,
        items: meetings.map((m) => ({
          id: m.id,
          label: m.title,
          meta: m.startsAt.toISOString().slice(0, 10),
          href: "/meetings",
        })),
      },
    };
  }

  if (actor.role === "team_lead") {
    const ledTeams = actor.ledTeamIds ?? [];
    const teamScope =
      ledTeams.length > 0
        ? {
            OR: [
              { assignee: { teamId: { in: ledTeams } } },
              { reviewerId: actor.id },
              { createdById: actor.id },
            ],
          }
        : { OR: [{ reviewerId: actor.id }, { createdById: actor.id }] };

    const [teamTasks, reviewQueue] = await Promise.all([
      db.task.findMany({
        where: { ...teamScope, status: { notIn: ["APPROVED", "CANCELLED"] } },
        select: { id: true, title: true, status: true },
        take: 5,
      }),
      db.task.findMany({
        where: { ...teamScope, status: "IN_REVIEW" },
        select: { id: true, title: true },
        take: 5,
      }),
    ]);

    return {
      "team-tasks": {
        value: teamTasks.length,
        items: teamTasks.map((t) => ({
          id: t.id,
          label: t.title,
          meta: t.status,
          href: `/tasks/${t.id}`,
        })),
      },
      "review-queue": {
        value: reviewQueue.length,
        items: reviewQueue.map((t) => ({
          id: t.id,
          label: t.title,
          href: "/approvals",
        })),
      },
      workload: { value: `${teamTasks.length} open team tasks` },
    };
  }

  // Member
  const [locked, changesRequested, today, thisWeek, meetings] =
    await Promise.all([
      db.task.findMany({
        where: { assigneeId: actor.id, status: "LOCKED" },
        select: { id: true, title: true },
        take: 5,
      }),
      db.task.findMany({
        where: { assigneeId: actor.id, status: "CHANGES_REQUESTED" },
        select: { id: true, title: true },
        take: 5,
      }),
      db.task.findMany({
        where: {
          assigneeId: actor.id,
          dueAt: { gte: startOfToday, lt: endOfToday },
          status: { notIn: ["APPROVED", "CANCELLED"] },
        },
        select: { id: true, title: true },
        take: 5,
      }),
      db.task.findMany({
        where: {
          assigneeId: actor.id,
          dueAt: { gte: startOfToday, lt: endOfWeek },
          status: { notIn: ["APPROVED", "CANCELLED"] },
        },
        select: { id: true, title: true },
        take: 5,
      }),
      db.meeting.findMany({
        where: {
          startsAt: { gte: now },
          attendees: { some: { userId: actor.id } },
        },
        select: { id: true, title: true },
        take: 5,
      }),
    ]);

  return {
    "locked-tasks": {
      value: locked.length,
      items: locked.map((t) => ({
        id: t.id,
        label: t.title,
        href: `/tasks/${t.id}`,
      })),
    },
    "changes-requested": {
      value: changesRequested.length,
      items: changesRequested.map((t) => ({
        id: t.id,
        label: t.title,
        href: `/tasks/${t.id}`,
      })),
    },
    today: {
      value: today.length,
      items: today.map((t) => ({
        id: t.id,
        label: t.title,
        href: `/tasks/${t.id}`,
      })),
    },
    "this-week": {
      value: thisWeek.length,
      items: thisWeek.map((t) => ({
        id: t.id,
        label: t.title,
        href: `/tasks/${t.id}`,
      })),
    },
    meetings: {
      value: meetings.length,
      items: meetings.map((m) => ({
        id: m.id,
        label: m.title,
        href: "/meetings",
      })),
    },
  };
}
