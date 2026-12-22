import { AppShell } from "@/components/app-shell";
import {
  NotificationsListClient,
  type NotificationListItem,
} from "@/components/notifications/notifications-list-client";
import { listNotifications } from "@/server/notifications";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

export default async function NotificationsPage() {
  const { user } = await requireUser();
  const notifications = await listNotifications({
    id: user.id,
    role: user.role as Role,
    teamId: user.teamId ?? null,
  });

  const items: NotificationListItem[] = notifications.map((n) => ({
    id: n.id,
    title: n.title,
    type: n.type,
    link: n.link,
    readAt: n.readAt ? n.readAt.toISOString() : null,
    createdAt: n.createdAt.toISOString(),
  }));

  const unreadCount = items.filter((n) => !n.readAt).length;

  return (
    <AppShell
      role={user.role as Role}
      userName={user.name}
      unreadNotifications={unreadCount}
    >
      <NotificationsListClient initialItems={items} />
    </AppShell>
  );
}
