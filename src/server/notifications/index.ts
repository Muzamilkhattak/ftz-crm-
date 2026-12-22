import { db } from "../db";
import type { Actor } from "../permissions";

export async function listNotifications(actor: Actor) {
  return db.notification.findMany({
    where: { userId: actor.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function getUnreadNotificationCount(actor: Actor): Promise<number> {
  return db.notification.count({
    where: { userId: actor.id, readAt: null },
  });
}

export async function markNotificationRead(actor: Actor, notificationId: string) {
  return db.notification.updateMany({
    where: { id: notificationId, userId: actor.id, readAt: null },
    data: { readAt: new Date() },
  });
}
