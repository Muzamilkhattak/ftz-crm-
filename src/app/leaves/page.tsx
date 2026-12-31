import { AppShell } from "@/components/app-shell";
import { LeavesWorkspace } from "@/components/leaves/leaves-workspace";
import {
  canApplyForLeave,
  canApproveLeaves,
  type EmployeeLeaveLite,
  type LeaveRecordItem,
  type LeaveStatusValue,
  type LeaveTypeValue,
} from "@/lib/leaves";
import { getKarachiAttendanceDateKey } from "@/server/attendance";
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import {
  applyLeaveAction,
  cancelOwnLeaveAction,
  decideLeaveAction,
} from "./actions";

export const dynamic = "force-dynamic";

export default async function LeavesPage() {
  const { user } = await requireUser();
  const role = user.role as Role;
  const canApprove = canApproveLeaves(role);
  const canApply = canApplyForLeave(role);
  const todayIso = getKarachiAttendanceDateKey();
  const currentYear = Number(todayIso.slice(0, 4));

  const [rawLeaves, rawEmployees] = await Promise.all([
    db.leaveRequest.findMany({
      where: canApprove ? {} : { userId: user.id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            jobTitle: true,
            team: { select: { name: true } },
          },
        },
        decidedBy: { select: { id: true, name: true } },
      },
      orderBy: [{ createdAt: "desc" }],
    }),
    db.user.findMany({
      where: canApprove
        ? { banned: false, role: { not: "ceo" } }
        : { id: user.id },
      select: {
        id: true,
        name: true,
        jobTitle: true,
        role: true,
        team: { select: { name: true } },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  const records: LeaveRecordItem[] = rawLeaves.map((l) => ({
    id: l.id,
    userId: l.userId,
    userName: l.user.name,
    userJobTitle: l.user.jobTitle ?? null,
    userTeamName: l.user.team?.name ?? null,
    type: l.type as LeaveTypeValue,
    startDate: l.startDate.toISOString().slice(0, 10),
    endDate: l.endDate.toISOString().slice(0, 10),
    daysCount: Number(l.daysCount),
    reason: l.reason,
    status: l.status as LeaveStatusValue,
    decidedById: l.decidedById,
    decidedByName: l.decidedBy?.name ?? null,
    decidedAt: l.decidedAt ? l.decidedAt.toISOString() : null,
    rejectionReason: l.rejectionReason ?? null,
    createdAt: l.createdAt.toISOString(),
  }));

  const employees: EmployeeLeaveLite[] = rawEmployees.map((e) => ({
    id: e.id,
    name: e.name,
    jobTitle: e.jobTitle ?? null,
    teamName: e.team?.name ?? null,
    role: e.role,
  }));

  return (
    <AppShell role={role} userName={user.name}>
      <LeavesWorkspace
        records={records}
        employees={employees}
        currentUserId={user.id}
        canApprove={canApprove}
        canApply={canApply}
        todayIso={todayIso}
        currentYear={currentYear}
        onApply={applyLeaveAction}
        onDecide={decideLeaveAction}
        onCancel={cancelOwnLeaveAction}
      />
    </AppShell>
  );
}
