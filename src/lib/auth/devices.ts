import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { DEVICE_TRUST_DAYS, MAX_TRUSTED_DEVICES } from "@/lib/config";

export const DEVICE_COOKIE = "nd_dev";

const DAY_MS = 86_400_000;
// 32 random bytes in base64url is exactly 43 characters.
const TOKEN_SHAPE = /^[A-Za-z0-9_-]{43}$/;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Marks a device as trusted for this user; returns the raw token (only its hash is stored). */
export async function trustDevice(userId: string, now: Date = new Date()): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await prisma.trustedDevice.create({
    data: { userId, tokenHash: hashToken(token), lastUsedAt: now, createdAt: now },
  });
  // Keep at most MAX_TRUSTED_DEVICES per user: drop the oldest beyond the cap.
  const stale = await prisma.trustedDevice.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: MAX_TRUSTED_DEVICES,
    select: { id: true },
  });
  if (stale.length > 0) {
    await prisma.trustedDevice.deleteMany({ where: { id: { in: stale.map((d) => d.id) } } });
  }
  return token;
}

/** True only if the token belongs to this user and was used within the trust window. Never throws on bad input. */
export async function isTrustedDevice(
  userId: string,
  rawToken: string | undefined,
  now: Date = new Date(),
): Promise<boolean> {
  if (!rawToken || !TOKEN_SHAPE.test(rawToken)) return false;
  const cutoff = new Date(now.getTime() - DEVICE_TRUST_DAYS * DAY_MS);
  // One atomic statement: check and extend together, so a concurrent untrust cannot make this throw.
  const { count } = await prisma.trustedDevice.updateMany({
    where: { tokenHash: hashToken(rawToken), userId, lastUsedAt: { gt: cutoff } },
    data: { lastUsedAt: now },
  });
  return count > 0;
}

export async function untrustAllDevices(userId: string): Promise<void> {
  await prisma.trustedDevice.deleteMany({ where: { userId } });
}

export async function readDeviceCookie(): Promise<string | undefined> {
  return (await cookies()).get(DEVICE_COOKIE)?.value;
}

export async function setDeviceCookie(token: string): Promise<void> {
  (await cookies()).set(DEVICE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DEVICE_TRUST_DAYS * 86_400,
  });
}

export async function clearDeviceCookie(): Promise<void> {
  (await cookies()).delete(DEVICE_COOKIE);
}
