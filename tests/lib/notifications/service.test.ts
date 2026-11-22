import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { markAllNotificationsRead, countUnreadNotifications, listNotifications, markNotificationsRead } from "@/lib/notifications/service";
import { resetDb } from "../../helpers/db";

let userId: string, otherId: string;

beforeEach(async () => {
  await resetDb();
  userId = (await prisma.user.create({ data: { phone: "+233244000011", roles: ["BUYER"] } })).id;
  otherId = (await prisma.user.create({ data: { phone: "+233244000012", roles: ["BUYER"] } })).id;
});

describe("countUnreadNotifications", () => {
  it("counts only the user's own unread notifications", async () => {
    await prisma.notification.createMany({
      data: [
        { userId, type: "NEW_OFFER", payload: {} },
        { userId, type: "NEW_MESSAGE", payload: {} },
        { userId: otherId, type: "NEW_OFFER", payload: {} },
      ],
    });
    expect(await countUnreadNotifications(userId)).toBe(2);
    const [first] = await listNotifications(userId);
    await markNotificationsRead(userId, [first.id]);
    expect(await countUnreadNotifications(userId)).toBe(1);
    expect(await countUnreadNotifications(otherId)).toBe(1);
  });
});

describe("markAllNotificationsRead", () => {
  it("clears every unread notification, even past the list cap, and only for that user", async () => {
    await prisma.notification.createMany({
      data: [
        ...Array.from({ length: 150 }, () => ({ userId, type: "NEW_OFFER" as const, payload: {} })),
        { userId: otherId, type: "NEW_OFFER" as const, payload: {} },
      ],
    });
    expect(await countUnreadNotifications(userId)).toBe(150);
    expect(await markAllNotificationsRead(userId)).toBe(150);
    expect(await countUnreadNotifications(userId)).toBe(0);
    expect(await countUnreadNotifications(otherId)).toBe(1);
  });
});
