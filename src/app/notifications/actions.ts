"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { listNotifications, markNotificationsRead } from "@/lib/notifications/service";

export async function markAllReadAction(): Promise<void> {
  const user = await requireUser("/notifications");
  const items = await listNotifications(user.id);
  await markNotificationsRead(user.id, items.filter((n) => !n.readAt).map((n) => n.id));
  revalidatePath("/", "layout"); // the header count lives in the layout
  redirect("/notifications");
}
