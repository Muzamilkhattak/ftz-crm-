import { AppShell } from "@/components/app-shell";
import {
  ReportsView,
  type ClientReportRow,
  type MemberReportRow,
} from "@/components/reports/reports-view";
import { getKarachiMonthRange } from "@/lib/dates";
import { db } from "@/server/db";
import { reportScope, type Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

async function buildMemberReportRows(
  userIds: string[],
  periodStart: Date,
  periodEnd: Date,
): Promise<MemberReportRow[]> {
  if (userIds.length === 0) return [];

  const [users, tasks, misses] = await Promise.all([
    db.user.findMany({
      where: { id: { in: userIds }, banned: false },
      select: {
        id: true,
        name: true,
        jobTitle: true,
        team: { select: { name: true } },
      },
      orderBy: { name: "asc" },
    }),
    db.task.findMany({
      where: { assigneeId: { in: userIds } },
      select: {
        id: true,
        assigneeId: true,
        status: true,
        originalDueAt: true,
        firstSubmittedAt: true,
        revisionCount: true,
      },
    }),
    db.taskMiss.findMany({
      where: {
        assigneeId: { in: userIds },
        lockedAt: { gte: periodStart, lt: periodEnd },
      },
      select: { assigneeId: true, taskId: true },
    }),
  ]);

  const now = new Date();
  const effectiveEnd = periodEnd < now ? periodEnd : now;

  return users.map((u) => {
    const myTasks = tasks.filter((t) => t.assigneeId === u.id);
    const myMisses = new Set(
      misses.filter((m) => m.assigneeId === u.id).map((m) => m.taskId),
    );

    let total = 0;
    let approved = 0;
    let due = 0;
    let onTime = 0;
    let revisionRounds = 0;
    let workload = 0;

    for (const t of myTasks) {
      total += 1;
      if (t.status === "APPROVED") approved += 1;
      if (
        t.status !== "DRAFT" &&
        t.status !== "APPROVED" &&
        t.status !== "CANCELLED"
      ) {
        workload += 1;
      }
      const inPeriod =
        t.originalDueAt !== null &&
        t.originalDueAt >= periodStart &&
        t.originalDueAt < effectiveEnd;
      if (
        inPeriod &&
        t.status !== "DRAFT" &&
        (t.status !== "CANCELLED" || myMisses.has(t.id))
      ) {
        due += 1;
        if (
          t.firstSubmittedAt &&
          t.originalDueAt &&
          t.firstSubmittedAt <= t.originalDueAt
        ) {
          onTime += 1;
        }
        revisionRounds += t.revisionCount;
      }
    }

    return {
      userId: u.id,
      name: u.name,
      jobTitle: u.jobTitle,
      department: u.team?.name ?? null,
      total,
      approved,
      progressPercent: total === 0 ? 0 : Math.round((approved / total) * 100),
      due,
      onTime,
      onTimePercent: due === 0 ? null : Math.round((onTime / due) * 100),
      missed: myMisses.size,
      revisionRounds,
      workload,
    };
  });
}

async function buildClientReportRows(
  periodStart: Date,
  periodEnd: Date,
): Promise<ClientReportRow[]> {
  const [clients, tasks, misses] = await Promise.all([
    db.client.findMany({
      where: { deletedAt: null },
      select: { id: true, company: true, status: true },
      orderBy: { company: "asc" },
    }),
    db.task.findMany({
      where: { clientId: { not: null } },
      select: {
        id: true,
        clientId: true,
        status: true,
        originalDueAt: true,
        firstSubmittedAt: true,
        revisionCount: true,
      },
    }),
    db.taskMiss.findMany({
      where: { lockedAt: { gte: periodStart, lt: periodEnd } },
      select: { taskId: true },
    }),
  ]);

  const missedSet = new Set(misses.map((m) => m.taskId));
  const now = new Date();
  const effectiveEnd = periodEnd < now ? periodEnd : now;

  return clients.map((c) => {
    const clientTasks = tasks.filter((t) => t.clientId === c.id);
    let total = 0;
    let approved = 0;
    let due = 0;
    let onTime = 0;
    let missed = 0;
    let revisionRounds = 0;

    for (const t of clientTasks) {
      total += 1;
      if (t.status === "APPROVED") approved += 1;
      if (missedSet.has(t.id)) missed += 1;
      const inPeriod =
        t.originalDueAt !== null &&
        t.originalDueAt >= periodStart &&
        t.originalDueAt < effectiveEnd;
      if (
        inPeriod &&
        t.status !== "DRAFT" &&
        (t.status !== "CANCELLED" || missedSet.has(t.id))
      ) {
        due += 1;
        if (
          t.firstSubmittedAt &&
          t.originalDueAt &&
          t.firstSubmittedAt <= t.originalDueAt
        ) {
          onTime += 1;
        }
        revisionRounds += t.revisionCount;
      }
    }

    return {
      clientId: c.id,
      company: c.company,
      status: c.status,
      total,
      approved,
      progressPercent: total === 0 ? 0 : Math.round((approved / total) * 100),
      due,
      onTime,
      onTimePercent: due === 0 ? null : Math.round((onTime / due) * 100),
      missed,
      revisionRounds,
    };
  });
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const scope = reportScope({ id: user.id, role });
  const sp = await searchParams;

  let scopedUserIds: string[] = [user.id];

  if (scope === "all") {
    const allUsers = await db.user.findMany({
      where: { banned: false },
      select: { id: true },
    });
    scopedUserIds = allUsers.map((u) => u.id);
  } else if (scope === "own_team") {
    const ledTeams = await db.team.findMany({
      where: { leadId: user.id },
      select: { id: true },
    });
    const teamMembers = await db.user.findMany({
      where: {
        banned: false,
        OR: [
          { id: user.id },
          { teamId: { in: ledTeams.map((t) => t.id) } },
        ],
      },
      select: { id: true },
    });
    scopedUserIds = teamMembers.map((u) => u.id);
  }

  const now = new Date();
  const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const { start: monthStart, end: monthEnd } = getKarachiMonthRange(
    now.getUTCFullYear(),
    now.getUTCMonth() + 1,
  );

  const hasCustomRange =
    Boolean(sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from)) &&
    Boolean(sp.to && /^\d{4}-\d{2}-\d{2}$/.test(sp.to));

  const customStart = hasCustomRange ? new Date(`${sp.from}T00:00:00Z`) : monthStart;
  const customEnd = hasCustomRange
    ? new Date(`${sp.to}T23:59:59Z`)
    : monthEnd;

  const [
    weeklyRows,
    monthlyRows,
    weeklyClientRows,
    monthlyClientRows,
    customRows,
    customClientRows,
  ] = await Promise.all([
    buildMemberReportRows(scopedUserIds, weekStart, now),
    buildMemberReportRows(scopedUserIds, monthStart, monthEnd),
    buildClientReportRows(weekStart, now),
    buildClientReportRows(monthStart, monthEnd),
    hasCustomRange
      ? buildMemberReportRows(scopedUserIds, customStart, customEnd)
      : Promise.resolve([]),
    hasCustomRange
      ? buildClientReportRows(customStart, customEnd)
      : Promise.resolve([]),
  ]);

  return (
    <AppShell role={role} userName={user.name}>
      <ReportsView
        weeklyRows={weeklyRows}
        monthlyRows={monthlyRows}
        weeklyClientRows={weeklyClientRows}
        monthlyClientRows={monthlyClientRows}
        customRows={customRows}
        customClientRows={customClientRows}
        initialFrom={hasCustomRange ? sp.from! : monthStart.toISOString().slice(0, 10)}
        initialTo={hasCustomRange ? sp.to! : now.toISOString().slice(0, 10)}
        hasCustomRange={hasCustomRange}
      />
    </AppShell>
  );
}
