import { AppShell } from "@/components/app-shell";
import {
  CalendarWorkspace,
  type CalendarEventItem,
} from "@/components/calendar/calendar-workspace";
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import {
  rescheduleTaskFromCalendarAction,
  updateTaskFromCalendarAction,
} from "./actions";

export default async function CalendarPage() {
  const { user } = await requireUser();
  const role = user.role as Role;
  const canEditAndAssign =
    role === "ceo" || role === "manager" || role === "team_lead";

  const ledTeams =
    role === "team_lead"
      ? await db.team.findMany({
          where: { leadId: user.id },
          select: { id: true },
        })
      : [];
  const ledTeamIds = ledTeams.map((t) => t.id);

  const [tasks, meetings, users] = await Promise.all([
    db.task.findMany({
      where: {
        dueAt: { not: null },
        ...(role === "ceo" || role === "manager"
          ? {}
          : role === "team_lead"
            ? {
                OR: [
                  { assignee: { teamId: { in: ledTeamIds } } },
                  { assigneeId: user.id },
                  { reviewerId: user.id },
                  { createdById: user.id },
                ],
              }
            : { OR: [{ assigneeId: user.id }, { createdById: user.id }] }),
      },
      include: {
        client: { select: { company: true } },
        assignee: { select: { id: true, name: true } },
      },
      orderBy: { dueAt: "asc" },
      take: 300,
    }),
    db.meeting.findMany({
      where:
        role === "ceo" || role === "manager"
          ? {}
          : {
              OR: [
                { createdById: user.id },
                { attendees: { some: { userId: user.id } } },
              ],
            },
      include: {
        client: { select: { company: true } },
        createdBy: { select: { id: true, name: true } },
      },
      orderBy: { startsAt: "asc" },
      take: 100,
    }),
    db.user.findMany({
      where: { banned: false },
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const events: CalendarEventItem[] = [
    ...tasks
      .filter((t) => t.dueAt !== null)
      .map((t) => {
        const isSocial = ["POST", "REEL", "EDIT", "SHOOT"].includes(t.type);
        const iso = t.dueAt!.toISOString();
        return {
          id: t.id,
          kind: (isSocial ? "social" : "task") as "task" | "social",
          title: t.title,
          date: iso.slice(0, 10),
          dueAtIso: iso,
          status: t.status,
          priority: t.priority,
          clientName: t.client?.company ?? null,
          assigneeId: t.assigneeId,
          assigneeName: t.assignee?.name ?? null,
          href: `/tasks/${t.id}`,
        };
      }),
    ...meetings.map((m) => {
      const iso = m.startsAt.toISOString();
      return {
        id: m.id,
        kind: "meeting" as const,
        title: m.title,
        date: iso.slice(0, 10),
        dueAtIso: iso,
        status: "SCHEDULED",
        clientName: m.client?.company ?? null,
        assigneeId: m.createdById,
        assigneeName: m.createdBy?.name ?? null,
        href: `/meetings/${m.id}`,
      };
    }),
  ];

  return (
    <AppShell role={role} userName={user.name}>
      <CalendarWorkspace
        initialEvents={events}
        users={users}
        currentUserId={user.id}
        canEditAndAssign={canEditAndAssign}
        rescheduleAction={rescheduleTaskFromCalendarAction}
        updateTaskAction={updateTaskFromCalendarAction}
      />
    </AppShell>
  );
}
