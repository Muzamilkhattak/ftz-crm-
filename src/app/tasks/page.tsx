import { AppShell } from "@/components/app-shell";
import { TasksView } from "@/components/tasks/tasks-view";
import type { TaskSummary } from "@/lib/task-views";
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { user } = await requireUser();
  const role = user.role as Role;
  const params = await searchParams;
  const view =
    params.view === "board" ||
    params.view === "calendar" ||
    params.view === "daily"
      ? params.view
      : "list";

  const ledTeams =
    role === "team_lead"
      ? await db.team.findMany({
          where: { leadId: user.id },
          select: { id: true },
        })
      : [];
  const ledTeamIds = ledTeams.map((t) => t.id);

  const rows = await db.task.findMany({
    where:
      role === "ceo" || role === "manager"
        ? {}
        : role === "team_lead"
          ? {
              OR: [
                { assignee: { teamId: { in: ledTeamIds } } },
                { reviewerId: user.id },
                { createdById: user.id },
                { assigneeId: user.id },
              ],
            }
          : { OR: [{ assigneeId: user.id }, { createdById: user.id }] },
    select: {
      id: true,
      title: true,
      status: true,
      priority: true,
      clientId: true,
      client: { select: { company: true } },
      projectId: true,
      project: { select: { name: true } },
      groupName: true,
      assigneeId: true,
      assignee: { select: { name: true } },
      dueAt: true,
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  const initialTasks: TaskSummary[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    status: r.status,
    priority: r.priority,
    clientId: r.clientId,
    clientName: r.client?.company ?? null,
    projectId: r.projectId,
    projectName: r.project?.name ?? null,
    groupName: r.groupName,
    assigneeId: r.assigneeId,
    assigneeName: r.assignee?.name ?? null,
    dueAt: r.dueAt ? r.dueAt.toISOString() : null,
  }));

  return (
    <AppShell role={role} userName={user.name}>
      <TasksView initialTasks={initialTasks} initialView={view} />
    </AppShell>
  );
}
