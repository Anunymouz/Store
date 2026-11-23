import { prisma } from "@/lib/db";

/**
 * Sliding-window limiter. Records a hit only when allowed. Atomic per key via a
 * transaction-scoped Postgres advisory lock, so concurrent callers cannot overshoot.
 */
export async function hit(
  key: string,
  limit: number,
  windowMs: number,
  now: Date = new Date(),
): Promise<{ ok: boolean; remaining: number }> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
    const count = await tx.rateLimitHit.count({
      where: { key, createdAt: { gt: new Date(now.getTime() - windowMs) } },
    });
    const ok = count < limit;
    if (ok) await tx.rateLimitHit.create({ data: { key, createdAt: now } });
    return { ok, remaining: Math.max(0, limit - count - (ok ? 1 : 0)) };
  });
}
