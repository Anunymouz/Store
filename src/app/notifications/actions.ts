"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { markAllNotificationsRead } from "@/lib/notifications/service";

export async function markAllReadAction(): Promise<void> {
  const user = await requireUser("/notifications");
  await markAllNotificationsRead(user.id);
  revalidatePath("/", "layout"); // the header count lives in the layout
  redirect("/notifications");
}
