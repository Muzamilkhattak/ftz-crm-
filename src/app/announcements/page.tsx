import { redirect } from "next/navigation";
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";
import { getUnreadNotificationCount } from "@/server/notifications";
import { AppShell } from "@/components/app-shell";
import {
  AnnouncementsManager,
  type AnnouncementItem,
} from "@/components/announcements/announcements-manager";

export const dynamic = "force-dynamic";

export default async function AnnouncementsPage() {
  const { user } = await requireUser();
  const role = user.role as Role;

  if (role !== "ceo") {
    redirect("/dashboard");
  }

  const [rows, unreadCount] = await Promise.all([
    db.announcement.findMany({
      orderBy: [{ createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        message: true,
        priority: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        createdBy: { select: { name: true, image: true } },
        _count: { select: { dismissals: true } },
      },
    }),
    getUnreadNotificationCount({
      id: user.id,
      role,
      teamId: user.teamId ?? null,
      ledTeamIds: [],
    }),
  ]);

  const initialItems: AnnouncementItem[] = rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));

  return (
    <AppShell
      role={role}
      userName={user.name}
      unreadNotifications={unreadCount}
    >
      <AnnouncementsManager initialItems={initialItems} />
    </AppShell>
  );
}
