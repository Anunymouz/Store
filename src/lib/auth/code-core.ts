import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { OTP_MAX_ATTEMPTS } from "@/lib/config";

/** One-time-code core (generate, hash, issue, verify) used by the email codes in codes.ts. */

const hashCode = (code: string) => createHash("sha256").update(code).digest();

export function generateCode(): string {
  if (process.env.OTP_TEST_MODE === "1" && process.env.NODE_ENV !== "production") return "000000";
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

/** Stores a new code row (hash only) for `identity` and returns the plain code. */
export async function issueCode(
  identity: { phone: string } | { email: string; purpose: "signup" | "login" | "reset" },
  ttlMinutes: number,
  now: Date,
  payload?: Prisma.InputJsonValue,
): Promise<string> {
  const code = generateCode();
  await prisma.otpCode.create({
    data: {
      ...identity,
      ...(payload !== undefined ? { payload } : {}),
      codeHash: hashCode(code).toString("hex"),
      expiresAt: new Date(now.getTime() + ttlMinutes * 60_000),
      createdAt: now,
    },
  });
  return code;
}

/** A dead code's payload is never needed again; clear it so pending data does not linger. */
async function clearPayload(id: string, payload: Prisma.JsonValue | null): Promise<void> {
  if (payload === null) return;
  await prisma.otpCode.updateMany({ where: { id }, data: { payload: Prisma.DbNull } });
}

export type VerifyCodeResult =
  | { ok: true; payload: Prisma.JsonValue | null }
  | { ok: false; reason: "invalid" | "expired" | "too_many_attempts" };

/**
 * Verifies `code` against the latest unconsumed row matching `where`. Reserves an attempt
 * atomically before comparing, consumes atomically on success, and on success consumes every
 * other outstanding code for the same identity (superseded codes must not work). Consuming a row also
 * clears its `payload` (set to SQL NULL) so pending data such as a password hash does not linger; the
 * payload read before the consume is returned to the caller.
 */
export async function verifyCode(
  where: Prisma.OtpCodeWhereInput,
  code: string,
  now: Date,
): Promise<VerifyCodeResult> {
  const otp = await prisma.otpCode.findFirst({
    where: { ...where, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!otp) return { ok: false, reason: "invalid" };
  if (otp.expiresAt <= now) {
    await clearPayload(otp.id, otp.payload);
    return { ok: false, reason: "expired" };
  }
  if (otp.attempts >= OTP_MAX_ATTEMPTS) {
    await clearPayload(otp.id, otp.payload);
    return { ok: false, reason: "too_many_attempts" };
  }

  // Atomically reserve an attempt before comparing, so concurrent guesses cannot exceed the limit.
  const reserved = await prisma.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null, attempts: { lt: OTP_MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (reserved.count === 0) {
    await clearPayload(otp.id, otp.payload);
    return { ok: false, reason: "too_many_attempts" };
  }

  const expected = Buffer.from(otp.codeHash, "hex");
  if (!timingSafeEqual(expected, hashCode(code))) {
    // That was the last allowed attempt: the code is dead, so drop its pending data now.
    if (otp.attempts + 1 >= OTP_MAX_ATTEMPTS) await clearPayload(otp.id, otp.payload);
    return { ok: false, reason: "invalid" };
  }

  // Atomic consume: only one concurrent verify can win.
  const matched = await prisma.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null },
    data: { consumedAt: now, payload: Prisma.DbNull },
  });
  if (matched.count === 0) return { ok: false, reason: "invalid" };
  await prisma.otpCode.updateMany({
    where: { ...where, consumedAt: null },
    data: { consumedAt: now, payload: Prisma.DbNull },
  });
  return { ok: true, payload: otp.payload };
}
