import { AppShell } from "@/components/app-shell";
import { DealsPipeline } from "@/components/deals/deals-pipeline";
import { requireUser } from "@/server/require-user";
import type { Role } from "@/server/permissions";
import {
  getUnreadNotificationCount,
} from "@/server/notifications";

export default async function DealsPage() {
  const { user } = await requireUser();
  const role = user.role as Role;

  const unreadCount = await getUnreadNotificationCount({
    id: user.id,
    role,
    teamId: user.teamId ?? null,
    ledTeamIds: [],
  });

  // TODO: Fetch deals data from database
  const stages: any[] = [];

  return (
    <AppShell
      role={role}
      userName={user.name}
      unreadNotifications={unreadCount}
    >
      <DealsPipeline stages={stages} />
    </AppShell>
  );
}
