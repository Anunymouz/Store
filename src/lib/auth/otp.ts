import { prisma } from "@/lib/db";
import { OTP_MAX_REQUESTS_PER_15_MIN, OTP_TTL_MINUTES } from "@/lib/config";
import { issueCode, verifyCode } from "@/lib/auth/code-core";
import { normalizeGhanaPhone } from "@/lib/phone";
import type { SmsSender } from "@/lib/sms/types";

export async function requestOtp(
  rawPhone: string,
  sms: SmsSender,
  now: Date = new Date(),
): Promise<{ ok: true } | { ok: false; reason: "invalid_phone" | "rate_limited" }> {
  const phone = normalizeGhanaPhone(rawPhone);
  if (!phone) return { ok: false, reason: "invalid_phone" };

  const recent = await prisma.otpCode.count({
    where: { phone, createdAt: { gt: new Date(now.getTime() - 15 * 60_000) } },
  });
  if (recent >= OTP_MAX_REQUESTS_PER_15_MIN) return { ok: false, reason: "rate_limited" };

  const code = await issueCode({ phone }, OTP_TTL_MINUTES, now);
  await sms.send(phone, `Your code is ${code}. It expires in ${OTP_TTL_MINUTES} minutes.`);
  return { ok: true };
}

export async function verifyOtp(
  rawPhone: string,
  code: string,
  now: Date = new Date(),
): Promise<
  { ok: true; userId: string; isNew: boolean } | { ok: false; reason: "invalid" | "expired" | "too_many_attempts" }
> {
  const phone = normalizeGhanaPhone(rawPhone);
  if (!phone) return { ok: false, reason: "invalid" };

  const result = await verifyCode({ phone }, code, now);
  if (!result.ok) return result;

  const existing = await prisma.user.findUnique({ where: { phone } });
  if (existing) return { ok: true, userId: existing.id, isNew: false };
  const user = await prisma.user.upsert({ where: { phone }, update: {}, create: { phone } });
  return { ok: true, userId: user.id, isNew: true };
}
