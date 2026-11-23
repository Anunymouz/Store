"use server";

import { redirect } from "next/navigation";
import { addMyPhone, signOutEverywhere } from "@/lib/auth/account";
import { clearDeviceCookie } from "@/lib/auth/devices";
import { requireUser } from "@/lib/auth/guards";
import { clearSessionCookie } from "@/lib/auth/session";

export async function addPhoneAction(formData: FormData): Promise<void> {
  const user = await requireUser("/account");
  const raw = formData.get("phone");
  const result = await addMyPhone(user.id, typeof raw === "string" ? raw : "");
  redirect(result === "ok" ? "/account" : `/account?error=${result}`);
}

export async function signOutEverywhereAction(): Promise<void> {
  const user = await requireUser("/account");
  await signOutEverywhere(user.id);
  await clearSessionCookie();
  await clearDeviceCookie();
  redirect("/");
}
