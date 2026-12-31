import { getDashboardData } from "@/server/dashboard";
import {
  getCeoLiveDashboard,
  getDashboardClients,
} from "@/server/dashboard/ceo-live";
import { db } from "@/server/db";
import {
  getUnreadNotificationCount,
  listNotifications,
} from "@/server/notifications";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import { AppShell } from "@/components/app-shell";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { CeoLiveDashboard } from "@/components/dashboard/ceo-live-dashboard";
import { ClientsCommandSection } from "@/components/dashboard/clients-command-section";

export const dynamic = "force-dynamic";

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

  // Real-time live command center for CEO, Manager & Team Lead
  if (role === "ceo" || role === "manager" || role === "team_lead") {
    const liveData = await getCeoLiveDashboard(actor, "month");
    return (
      <AppShell
        role={role}
        userName={user.name}
        unreadNotifications={liveData.unreadNotifications}
      >
        <CeoLiveDashboard initialData={liveData} role={role} />
      </AppShell>
    );
  }

  const [clients, data, notifications, unreadCount] = await Promise.all([
    getDashboardClients(),
    getDashboardData(actor),
    listNotifications(actor),
    getUnreadNotificationCount(actor),
  ]);

  return (
    <AppShell
      role={role}
      userName={user.name}
      unreadNotifications={unreadCount}
    >
      <div className="space-y-8">
        <ClientsCommandSection clients={clients} canCreateClient={false} />
        <DashboardView
          role={role}
          data={data}
          notifications={notifications.slice(0, 5)}
        />
      </div>
    </AppShell>
  );
}
