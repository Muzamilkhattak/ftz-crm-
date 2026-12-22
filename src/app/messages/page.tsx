import { AppShell } from "@/components/app-shell";
import {
  TeamChatClient,
  type ChatMember,
} from "@/components/messages/team-chat-client";
import { db } from "@/server/db";
import type { Role } from "@/server/permissions";
import { requireUser } from "@/server/require-user";

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ with?: string }>;
}) {
  const { user } = await requireUser();
  const sp = await searchParams;

  const [users, unreadCounts] = await Promise.all([
    db.user.findMany({
      where: { banned: false, id: { not: user.id } },
      select: {
        id: true,
        name: true,
        image: true,
        jobTitle: true,
        role: true,
        team: { select: { name: true } },
      },
      orderBy: { name: "asc" },
    }),
    db.directMessage.groupBy({
      by: ["senderId"],
      where: { recipientId: user.id, readAt: null },
      _count: { id: true },
    }),
  ]);

  const unreadMap = new Map(
    unreadCounts.map((row) => [row.senderId, row._count.id]),
  );

  const members: ChatMember[] = users.map((u) => ({
    id: u.id,
    name: u.name,
    image: u.image ?? null,
    jobTitle: u.jobTitle ?? null,
    role: u.role,
    department: u.team?.name ?? null,
    unreadCount: unreadMap.get(u.id) ?? 0,
  }));

  return (
    <AppShell role={user.role as Role} userName={user.name}>
      <TeamChatClient
        currentUserId={user.id}
        members={members}
        initialSelectedId={sp.with ?? null}
      />
    </AppShell>
  );
}
