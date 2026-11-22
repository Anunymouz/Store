import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db";
import { OTP_MAX_ATTEMPTS, OTP_MAX_REQUESTS_PER_15_MIN, OTP_TTL_MINUTES } from "@/lib/config";
import { normalizeGhanaPhone } from "@/lib/phone";
import type { SmsSender } from "@/lib/sms/types";

const hashCode = (code: string) => createHash("sha256").update(code).digest();

function generateCode(): string {
  if (process.env.OTP_TEST_MODE === "1" && process.env.NODE_ENV !== "production") return "000000";
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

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

  const code = generateCode();
  await prisma.otpCode.create({
    data: {
      phone,
      codeHash: hashCode(code).toString("hex"),
      expiresAt: new Date(now.getTime() + OTP_TTL_MINUTES * 60_000),
      createdAt: now,
    },
  });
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

  const otp = await prisma.otpCode.findFirst({
    where: { phone, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!otp) return { ok: false, reason: "invalid" };
  if (otp.expiresAt <= now) return { ok: false, reason: "expired" };
  if (otp.attempts >= OTP_MAX_ATTEMPTS) return { ok: false, reason: "too_many_attempts" };

  // Atomically reserve an attempt before comparing, so concurrent guesses cannot exceed the limit.
  const reserved = await prisma.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null, attempts: { lt: OTP_MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (reserved.count === 0) return { ok: false, reason: "too_many_attempts" };

  const expected = Buffer.from(otp.codeHash, "hex");
  if (!timingSafeEqual(expected, hashCode(code))) return { ok: false, reason: "invalid" };

  // Atomic consume: only one concurrent verify can win (guard on the matched row).
  const matched = await prisma.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null },
    data: { consumedAt: now },
  });
  if (matched.count === 0) return { ok: false, reason: "invalid" };
  // Invalidate any other outstanding codes for this phone (superseded SMS must not log in).
  await prisma.otpCode.updateMany({ where: { phone, consumedAt: null }, data: { consumedAt: now } });

  const existing = await prisma.user.findUnique({ where: { phone } });
  if (existing) return { ok: true, userId: existing.id, isNew: false };
  const user = await prisma.user.upsert({ where: { phone }, update: {}, create: { phone } });
  return { ok: true, userId: user.id, isNew: true };
}
