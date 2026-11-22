import { beforeEach, describe, expect, it } from "vitest";
import { createSession, destroySession, getUserBySessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { resetDb } from "../../helpers/db";

const T0 = new Date("2026-01-01T10:00:00Z");
const day = (n: number) => new Date(T0.getTime() + n * 86_400_000);

describe("sessions", () => {
  let userId: string;
  beforeEach(async () => {
    await resetDb();
    userId = (await prisma.user.create({ data: { phone: "+233244123456" } })).id;
  });

  it("resolves a token to its user and stores only a hash", async () => {
    const token = await createSession(userId, T0);
    expect((await getUserBySessionToken(token, day(1)))?.id).toBe(userId);
    const row = await prisma.session.findFirstOrThrow();
    expect(row.tokenHash).not.toBe(token);
  });

  it("expires after 30 days", async () => {
    const token = await createSession(userId, T0);
    expect(await getUserBySessionToken(token, day(31))).toBeNull();
  });

  it("is gone after destroySession", async () => {
    const token = await createSession(userId, T0);
    await destroySession(token);
    expect(await getUserBySessionToken(token, day(1))).toBeNull();
  });

  it("rejects unknown tokens", async () => {
    expect(await getUserBySessionToken("nope", T0)).toBeNull();
  });
});
