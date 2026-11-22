import { prisma } from "@/lib/db";

export async function listNotifications(userId: string) {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
  });
}

/** Marks only the caller's own unread notifications as read; returns how many changed. */
export async function markNotificationsRead(userId: string, ids: string[], now: Date = new Date()): Promise<number> {
  if (ids.length === 0) return 0;
  const { count } = await prisma.notification.updateMany({
    where: { userId, id: { in: ids }, readAt: null },
    data: { readAt: now },
  });
  return count;
}

/** Marks every unread notification of the user as read (not just the first page); returns how many changed. */
export async function markAllNotificationsRead(userId: string, now: Date = new Date()): Promise<number> {
  const { count } = await prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: now } });
  return count;
}

export async function countUnreadNotifications(userId: string): Promise<number> {
  return prisma.notification.count({ where: { userId, readAt: null } });
}
