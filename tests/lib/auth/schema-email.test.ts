import { beforeEach, describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { resetDb } from "../../helpers/db";

async function code(fn: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError) return e.code;
    throw e;
  }
  return undefined;
}

describe("email auth schema", () => {
  beforeEach(resetDb);

  it("creates a user with only an email", async () => {
    const u = await prisma.user.create({ data: { email: "a@example.com" } });
    expect(u.phone).toBeNull();
    expect(u.passwordHash).toBeNull();
    expect(u.emailVerifiedAt).toBeNull();
  });

  it("allows many users with a null phone", async () => {
    await prisma.user.create({ data: { email: "a@example.com" } });
    await prisma.user.create({ data: { email: "b@example.com" } });
  });

  it("rejects a duplicate email and a duplicate phone", async () => {
    await prisma.user.create({ data: { email: "a@example.com", phone: "+233201234567" } });
    expect(await code(() => prisma.user.create({ data: { email: "a@example.com" } }))).toBe("P2002");
    expect(await code(() => prisma.user.create({ data: { phone: "+233201234567" } }))).toBe("P2002");
  });

  it("rejects a duplicate OAuth (provider, providerUserId)", async () => {
    const a = await prisma.user.create({ data: { email: "a@example.com" } });
    const b = await prisma.user.create({ data: { email: "b@example.com" } });
    await prisma.oAuthAccount.create({ data: { userId: a.id, provider: "GOOGLE", providerUserId: "g1" } });
    expect(
      await code(() => prisma.oAuthAccount.create({ data: { userId: b.id, provider: "GOOGLE", providerUserId: "g1" } })),
    ).toBe("P2002");
    await prisma.oAuthAccount.create({ data: { userId: b.id, provider: "APPLE", providerUserId: "g1" } });
  });

  it("rejects a duplicate TrustedDevice tokenHash", async () => {
    const a = await prisma.user.create({ data: { email: "a@example.com" } });
    await prisma.trustedDevice.create({ data: { userId: a.id, tokenHash: "h1" } });
    expect(await code(() => prisma.trustedDevice.create({ data: { userId: a.id, tokenHash: "h1" } }))).toBe("P2002");
  });

  it("stores an email OtpCode with purpose and payload, and a RateLimitHit", async () => {
    const o = await prisma.otpCode.create({
      data: { email: "a@example.com", purpose: "signup", payload: { name: "Ama" }, codeHash: "x", expiresAt: new Date() },
    });
    expect(o.phone).toBeNull();
    expect(o.purpose).toBe("signup");
    await prisma.rateLimitHit.create({ data: { key: "k" } });
  });

  it("cascades OAuth accounts and trusted devices when the user is deleted", async () => {
    const a = await prisma.user.create({ data: { email: "a@example.com" } });
    await prisma.oAuthAccount.create({ data: { userId: a.id, provider: "GOOGLE", providerUserId: "g1" } });
    await prisma.trustedDevice.create({ data: { userId: a.id, tokenHash: "h1" } });
    await prisma.user.delete({ where: { id: a.id } });
    expect(await prisma.oAuthAccount.count()).toBe(0);
    expect(await prisma.trustedDevice.count()).toBe(0);
  });
});
