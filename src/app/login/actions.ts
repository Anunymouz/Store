"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requestOtp, verifyOtp } from "@/lib/auth/otp";
import { SESSION_COOKIE, clearSessionCookie, createSession, destroySession, setSessionCookie } from "@/lib/auth/session";
import { safeNext } from "@/lib/auth/guards";
import { getSmsSender } from "@/lib/sms";
import { normalizeGhanaPhone } from "@/lib/phone";
import { prisma } from "@/lib/db";

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

function withNext(path: string, params: Record<string, string>, next: string | null) {
  const q = new URLSearchParams(params);
  if (next) q.set("next", next);
  return `${path}?${q.toString()}`;
}

export async function requestCode(formData: FormData): Promise<void> {
  const next = safeNext(str(formData.get("next")));
  const phone = normalizeGhanaPhone(str(formData.get("phone")));
  if (!phone) redirect(withNext("/login", { error: "invalid_phone" }, next));
  const result = await requestOtp(phone, getSmsSender());
  if (!result.ok) redirect(withNext("/login", { error: result.reason }, next));
  redirect(withNext("/login/verify", { phone }, next));
}

export async function verifyCode(formData: FormData): Promise<void> {
  const next = safeNext(str(formData.get("next")));
  const phone = str(formData.get("phone"));
  const result = await verifyOtp(phone, str(formData.get("code")).trim());
  if (!result.ok) redirect(withNext("/login/verify", { phone, error: result.reason }, next));

  await setSessionCookie(await createSession(result.userId));
  const user = await prisma.user.findUniqueOrThrow({ where: { id: result.userId } });
  if (result.isNew || !user.primaryRole) redirect("/onboarding");
  redirect(next ?? (user.primaryRole === "BUYER" ? "/" : "/seller/feed"));
}

export async function logout(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) await destroySession(token);
  await clearSessionCookie();
  redirect("/");
}
