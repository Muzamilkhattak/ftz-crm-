import Link from "next/link";
import { getDashboardData } from "@/server/dashboard";
import { db } from "@/server/db";
import {
  getUnreadNotificationCount,
  listNotifications,
} from "@/server/notifications";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import { AppShell } from "@/components/app-shell";
import { DashboardView } from "@/components/dashboard/dashboard-view";

export default async function DashboardPage() {
  const { user } = await requireUser();
  const role = user.role as Role;

  const ledTeams =
    role === "team_lead"
      ? await db.team.findMany({
          where: { leadId: user.id },
          select: { id: true },
        })
      : [];

  const actor = {
    id: user.id,
    role,
    teamId: user.teamId ?? null,
    ledTeamIds: ledTeams.map((t) => t.id),
  };

  const [data, notifications, unreadCount] = await Promise.all([
    getDashboardData(actor),
    listNotifications(actor),
    getUnreadNotificationCount(actor),
  ]);

  // TODO: Fetch dashboard metrics from database
  const metrics = {};

  // TODO: Fetch revenue chart data from database
  const charts = {};

  // TODO: Fetch tasks from database
  const tasks: any[] = [];

  // TODO: Fetch recent deals from database
  const deals: any[] = [];

  return (
    <AppShell
      role={role}
      userName={user.name}
      unreadNotifications={unreadCount}
    >
      <DashboardView
        role={role}
        data={data}
        notifications={notifications.slice(0, 5)}
        metrics={metrics}
        charts={charts}
        tasks={tasks}
        deals={deals}
      />
    </AppShell>
  );
}
