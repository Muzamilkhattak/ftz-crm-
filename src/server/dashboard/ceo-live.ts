import { db } from "@/server/db";
import type { Role } from "@/server/permissions";

export type LivePeriod = "week" | "month" | "quarter" | "all";

export interface MemberReportRow {
  id: string;
  name: string;
  email: string;
  role: string;
  jobTitle: string | null;
  image: string | null;
  teamName: string | null;
  assigned: number;
  completed: number;
  inProgress: number;
  inReview: number;
  revision: number;
  overdue: number;
  completionPct: number;
  hoursLogged: number;
  attendanceToday: "PRESENT" | "LATE" | null;
}

export interface LiveActivityItem {
  id: string;
  actorName: string;
  actorImage: string | null;
  action: string;
  summary: string;
  link: string;
  category: "task" | "audit";
  createdAt: string;
}

export interface ClientSummaryRow {
  id: string;
  company: string;
  status: string;
  industry: string | null;
  packageName: string | null;
  services: string[];
  logoUrl: string | null;
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  inReviewTasks: number;
  overdueTasks: number;
  todayTasks: number;
  mediaTasks: number;
  completionPct: number;
}

export interface CeoLiveDashboardData {
  period: LivePeriod;
  updatedAt: string;
  clients: ClientSummaryRow[];
  stats: {
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    inReviewTasks: number;
    overdueTasks: number;
    completionRate: number;
    activeClients: number;
    activeProjects: number;
    totalMembers: number;
    presentToday: number;
    totalHoursLogged: number;
    revenueTotal: number;
    revenueCurrency: string;
  };
  trendData: Array<{
    month: string;
    revenue: number;
    previous: number;
  }>;
  taskStageData: Array<{
    stage: string;
    count: number;
    color: string;
  }>;
  scatterData: Array<{
    id: string;
    name: string;
    value: number;
    probability: number;
    daysInStage: number;
    color: string;
  }>;
  memberReports: MemberReportRow[];
  recentActivity: LiveActivityItem[];
  recentTasks: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
    clientName: string | null;
    assigneeName: string;
    dueAt: string | null;
  }>;
  unreadNotifications: number;
}

function getPeriodStart(period: LivePeriod, now: Date): Date | null {
  if (period === "all") return null;
  const d = new Date(now);
  if (period === "week") {
    d.setDate(d.getDate() - 7);
    return d;
  }
  if (period === "month") {
    d.setDate(d.getDate() - 30);
    return d;
  }
  d.setDate(d.getDate() - 90);
  return d;
}

function getDateKey(d: Date): string {
  // PKT (UTC+5) day key
  return new Date(d.getTime() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

const CLIENT_STATUS_ORDER: Record<string, number> = {
  ACTIVE: 0,
  LEAD: 1,
  PAUSED: 2,
  CLOSED: 3,
};
const MEDIA_TASK_TYPES = new Set(["POST", "REEL", "EDIT", "SHOOT"]);

/**
 * Shared loader for the dashboard "All Clients" overview grid (used by CEO, Manager,
 * Team Lead, AND regular Members on `/dashboard`).
 */
export async function getDashboardClients(
  now: Date = new Date(),
): Promise<ClientSummaryRow[]> {
  const todayKey = getDateKey(now);
  const [allClients, allClientTasks, clientLogos] = await Promise.all([
    db.client.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        company: true,
        status: true,
        industry: true,
        packageName: true,
        services: true,
      },
      orderBy: [{ status: "asc" }, { company: "asc" }],
    }),
    db.task.findMany({
      where: { clientId: { not: null } },
      select: {
        clientId: true,
        status: true,
        type: true,
        dueAt: true,
        createdAt: true,
      },
    }),
    db.document.findMany({
      where: {
        clientId: { not: null },
        name: "Client Logo",
        externalUrl: { not: null },
      },
      select: { clientId: true, externalUrl: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const logoByClient = new Map<string, string>();
  for (const doc of clientLogos) {
    if (doc.clientId && doc.externalUrl && !logoByClient.has(doc.clientId)) {
      logoByClient.set(doc.clientId, doc.externalUrl);
    }
  }

  const tasksByClient = new Map<string, typeof allClientTasks>();
  for (const t of allClientTasks) {
    if (!t.clientId) continue;
    const arr = tasksByClient.get(t.clientId) ?? [];
    arr.push(t);
    tasksByClient.set(t.clientId, arr);
  }

  return allClients
    .map((c) => {
      const cTasks = tasksByClient.get(c.id) ?? [];
      const total = cTasks.length;
      const completed = cTasks.filter(
        (t) => t.status === "APPROVED" || t.status === "LOCKED",
      ).length;
      const inProgress = cTasks.filter(
        (t) => t.status === "IN_PROGRESS" || t.status === "ASSIGNED",
      ).length;
      const inReview = cTasks.filter((t) => t.status === "IN_REVIEW").length;
      const overdue = cTasks.filter(
        (t) =>
          t.dueAt &&
          t.dueAt < now &&
          t.status !== "APPROVED" &&
          t.status !== "LOCKED" &&
          t.status !== "CANCELLED",
      ).length;
      const todayTasks = cTasks.filter((t) => {
        const ref = t.dueAt ?? t.createdAt;
        return getDateKey(ref) === todayKey;
      }).length;
      const mediaTasks = cTasks.filter((t) => MEDIA_TASK_TYPES.has(t.type)).length;
      const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;

      return {
        id: c.id,
        company: c.company,
        status: c.status,
        industry: c.industry,
        packageName: c.packageName,
        services: c.services,
        logoUrl: logoByClient.get(c.id) ?? null,
        totalTasks: total,
        completedTasks: completed,
        inProgressTasks: inProgress,
        inReviewTasks: inReview,
        overdueTasks: overdue,
        todayTasks,
        mediaTasks,
        completionPct,
      };
    })
    .sort((a, b) => {
      const statusDiff =
        (CLIENT_STATUS_ORDER[a.status] ?? 9) -
        (CLIENT_STATUS_ORDER[b.status] ?? 9);
      if (statusDiff !== 0) return statusDiff;
      return (
        b.todayTasks - a.todayTasks ||
        b.totalTasks - a.totalTasks ||
        a.company.localeCompare(b.company)
      );
    });
}

export async function getCeoLiveDashboard(
  actor: { id: string; role: Role; ledTeamIds?: string[] },
  period: LivePeriod = "month",
): Promise<CeoLiveDashboardData> {
  const now = new Date();
  const periodStart = getPeriodStart(period, now);
  const todayKey = getDateKey(now);

  // Scope users based on role (CEO & Manager see all; Team Lead sees their teams)
  const userWhere =
    actor.role === "ceo" || actor.role === "manager"
      ? { banned: false }
      : actor.role === "team_lead" && actor.ledTeamIds?.length
        ? { banned: false, teamId: { in: actor.ledTeamIds } }
        : { id: actor.id };

  const taskWhere = periodStart ? { createdAt: { gte: periodStart } } : {};

  const [
    users,
    clients,
    tasks,
    activeClients,
    activeProjects,
    attendancesToday,
    timeEntries,
    paidInvoices,
    taskEvents,
    auditLogs,
    unreadNotifications,
  ] = await Promise.all([
    db.user.findMany({
      where: userWhere,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        jobTitle: true,
        image: true,
        team: { select: { name: true } },
      },
      orderBy: [{ role: "asc" }, { name: "asc" }],
    }),
    getDashboardClients(now),
    db.task.findMany({
      where: taskWhere,
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        assigneeId: true,
        dueAt: true,
        createdAt: true,
        updatedAt: true,
        client: { select: { company: true } },
        assignee: { select: { id: true, name: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    db.client.count({
      where: { deletedAt: null, status: "ACTIVE" },
    }),
    db.project.count({
      where: { status: "ACTIVE" },
    }),
    db.attendance.findMany({
      where: { dateKey: todayKey },
      select: { userId: true, status: true },
    }),
    db.timeEntry.findMany({
      where: periodStart ? { startedAt: { gte: periodStart } } : {},
      select: { userId: true, duration: true, startedAt: true },
    }),
    db.invoice.findMany({
      where: {
        status: { in: ["PAID", "PARTIAL"] },
        ...(periodStart ? { issueDate: { gte: periodStart } } : {}),
      },
      select: { total: true, currency: true, issueDate: true },
    }),
    db.taskEvent.findMany({
      take: 15,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        taskId: true,
        action: true,
        fromValue: true,
        toValue: true,
        createdAt: true,
        task: { select: { title: true } },
        actor: { select: { name: true, image: true } },
      },
    }),
    db.auditLog.findMany({
      take: 15,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        action: true,
        entity: true,
        entityId: true,
        createdAt: true,
        actor: { select: { name: true, image: true } },
      },
    }),
    db.notification.count({
      where: { userId: actor.id, readAt: null },
    }),
  ]);

  // Task aggregates
  const statusCounts: Record<string, number> = {
    DRAFT: 0,
    ASSIGNED: 0,
    IN_PROGRESS: 0,
    IN_REVIEW: 0,
    CHANGES_REQUESTED: 0,
    APPROVED: 0,
    LOCKED: 0,
    CANCELLED: 0,
  };

  let overdueTasks = 0;
  for (const t of tasks) {
    statusCounts[t.status] = (statusCounts[t.status] ?? 0) + 1;
    if (
      t.dueAt &&
      t.dueAt < now &&
      t.status !== "APPROVED" &&
      t.status !== "LOCKED" &&
      t.status !== "CANCELLED"
    ) {
      overdueTasks += 1;
    }
  }

  const totalTasks = tasks.length;
  const completedTasks = (statusCounts.APPROVED ?? 0) + (statusCounts.LOCKED ?? 0);
  const inReviewTasks = statusCounts.IN_REVIEW ?? 0;
  const pendingTasks =
    (statusCounts.ASSIGNED ?? 0) +
    (statusCounts.IN_PROGRESS ?? 0) +
    (statusCounts.CHANGES_REQUESTED ?? 0) +
    (statusCounts.DRAFT ?? 0);
  const completionRate =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // Attendance map
  const attendanceMap = new Map<string, "PRESENT" | "LATE">();
  for (const a of attendancesToday) {
    attendanceMap.set(a.userId, a.status);
  }

  // Hours logged per user
  const hoursMap = new Map<string, number>();
  let totalSeconds = 0;
  for (const te of timeEntries) {
    const secs = te.duration ?? 0;
    totalSeconds += secs;
    hoursMap.set(te.userId, (hoursMap.get(te.userId) ?? 0) + secs);
  }

  // Per-member real-time reports
  const memberReports: MemberReportRow[] = users.map((u) => {
    const userTasks = tasks.filter((t) => t.assigneeId === u.id);
    const assigned = userTasks.length;
    const completed = userTasks.filter(
      (t) => t.status === "APPROVED" || t.status === "LOCKED",
    ).length;
    const inProgress = userTasks.filter(
      (t) => t.status === "IN_PROGRESS" || t.status === "ASSIGNED",
    ).length;
    const inReview = userTasks.filter((t) => t.status === "IN_REVIEW").length;
    const revision = userTasks.filter(
      (t) => t.status === "CHANGES_REQUESTED",
    ).length;
    const overdue = userTasks.filter(
      (t) =>
        t.dueAt &&
        t.dueAt < now &&
        t.status !== "APPROVED" &&
        t.status !== "LOCKED" &&
        t.status !== "CANCELLED",
    ).length;
    const completionPct =
      assigned > 0 ? Math.round((completed / assigned) * 100) : 0;
    const hoursLogged = Math.round(((hoursMap.get(u.id) ?? 0) / 3600) * 10) / 10;

    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      jobTitle: u.jobTitle,
      image: u.image,
      teamName: u.team?.name ?? null,
      assigned,
      completed,
      inProgress,
      inReview,
      revision,
      overdue,
      completionPct,
      hoursLogged,
      attendanceToday: attendanceMap.get(u.id) ?? null,
    };
  });

  // Sort members with most tasks / activity first
  memberReports.sort((a, b) => b.assigned - a.assigned || b.completed - a.completed);

  // Revenue total
  let revenueTotal = 0;
  let revenueCurrency = "USD";
  for (const inv of paidInvoices) {
    revenueTotal += Number(inv.total);
    if (inv.currency) revenueCurrency = inv.currency;
  }

  // Trend chart data (6 rolling buckets: days for week, weeks for month, months for quarter/all)
  const bucketCount = 6;
  const trendData: Array<{ month: string; revenue: number; previous: number }> = [];
  for (let i = bucketCount - 1; i >= 0; i--) {
    const start = new Date(now);
    const end = new Date(now);
    let label = "";

    if (period === "week") {
      start.setDate(now.getDate() - (i + 1));
      end.setDate(now.getDate() - i);
      label = end.toLocaleDateString("en-US", { weekday: "short" });
    } else if (period === "month") {
      start.setDate(now.getDate() - (i + 1) * 5);
      end.setDate(now.getDate() - i * 5);
      label = end.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    } else {
      start.setMonth(now.getMonth() - (i + 1));
      end.setMonth(now.getMonth() - i);
      label = end.toLocaleDateString("en-US", { month: "short" });
    }

    const createdInBucket = tasks.filter(
      (t) => t.createdAt >= start && t.createdAt < end,
    ).length;
    const completedInBucket = tasks.filter(
      (t) =>
        t.status === "APPROVED" &&
        t.updatedAt >= start &&
        t.updatedAt < end,
    ).length;

    trendData.push({
      month: label,
      revenue: completedInBucket,
      previous: createdInBucket,
    });
  }

  // 3D Pipeline Funnel data (real task statuses)
  const taskStageData = [
    { stage: "Assigned", count: statusCounts.ASSIGNED ?? 0, color: "#3b82f6" },
    { stage: "In Progress", count: statusCounts.IN_PROGRESS ?? 0, color: "#6366f1" },
    { stage: "In Review", count: statusCounts.IN_REVIEW ?? 0, color: "#f59e0b" },
    { stage: "Changes Requested", count: statusCounts.CHANGES_REQUESTED ?? 0, color: "#ef4444" },
    { stage: "Approved", count: (statusCounts.APPROVED ?? 0) + (statusCounts.LOCKED ?? 0), color: "#10b981" },
  ].filter((s) => s.count > 0);

  // 3D Scatter data (real team member workload × completion × active tasks)
  const scatterColors = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#ef4444", "#06b6d4"];
  const scatterData = memberReports.slice(0, 12).map((m, idx) => ({
    id: m.id,
    name: m.name,
    value: Math.max(m.assigned * 10 + m.hoursLogged * 5, 10),
    probability: m.completionPct,
    daysInStage: Math.max(m.overdue * 5 + m.inProgress * 3, 2),
    color: scatterColors[idx % scatterColors.length]!,
  }));

  // Combined live activity stream
  const activity: LiveActivityItem[] = [
    ...taskEvents.map((e) => ({
      id: `te-${e.id}`,
      actorName: e.actor?.name ?? "System",
      actorImage: e.actor?.image ?? null,
      action: e.action.replace(/_/g, " "),
      summary: `${e.task?.title ?? "Task"}${e.toValue ? ` → ${e.toValue}` : ""}`,
      link: `/tasks/${e.taskId}`,
      category: "task" as const,
      createdAt: e.createdAt.toISOString(),
    })),
    ...auditLogs.map((a) => ({
      id: `al-${a.id}`,
      actorName: a.actor?.name ?? "System",
      actorImage: a.actor?.image ?? null,
      action: a.action.replace(/_/g, " "),
      summary: `${a.entity}${a.entityId ? ` #${a.entityId.slice(0, 6)}` : ""}`,
      link: "/audit-log",
      category: "audit" as const,
      createdAt: a.createdAt.toISOString(),
    })),
  ]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 18);

  const recentTasks = tasks.slice(0, 10).map((t) => ({
    id: t.id,
    title: t.title,
    status: t.status,
    priority: t.priority,
    clientName: t.client?.company ?? null,
    assigneeName: t.assignee?.name ?? "Unassigned",
    dueAt: t.dueAt ? t.dueAt.toISOString() : null,
  }));

  return {
    period,
    updatedAt: now.toISOString(),
    clients,
    stats: {
      totalTasks,
      completedTasks,
      pendingTasks,
      inReviewTasks,
      overdueTasks,
      completionRate,
      activeClients,
      activeProjects,
      totalMembers: users.length,
      presentToday: attendanceMap.size,
      totalHoursLogged: Math.round((totalSeconds / 3600) * 10) / 10,
      revenueTotal,
      revenueCurrency,
    },
    trendData,
    taskStageData,
    scatterData,
    memberReports,
    recentActivity: activity,
    recentTasks,
    unreadNotifications,
  };
}
