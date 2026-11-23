import { beforeEach, describe, expect, it } from "vitest";
import { isTrustedDevice, trustDevice, untrustAllDevices } from "@/lib/auth/devices";
import { prisma } from "@/lib/db";
import { resetDb } from "../../helpers/db";

const T0 = new Date("2026-01-01T10:00:00Z");
const day = (n: number) => new Date(T0.getTime() + n * 86_400_000);

describe("trusted devices", () => {
  let userId: string;
  let otherId: string;
  beforeEach(async () => {
    await resetDb();
    userId = (await prisma.user.create({ data: { email: "a@example.com" } })).id;
    otherId = (await prisma.user.create({ data: { email: "b@example.com" } })).id;
  });

  it("is trusted for the owner and stores only a hash", async () => {
    const token = await trustDevice(userId, T0);
    expect(await isTrustedDevice(userId, token, day(1))).toBe(true);
    const row = await prisma.trustedDevice.findFirstOrThrow();
    expect(row.tokenHash).not.toBe(token);
  });

  it("is not trusted for a different user with the same token", async () => {
    const token = await trustDevice(userId, T0);
    expect(await isTrustedDevice(otherId, token, day(1))).toBe(false);
  });

  it("returns false for undefined, empty and malformed tokens", async () => {
    expect(await isTrustedDevice(userId, undefined, T0)).toBe(false);
    expect(await isTrustedDevice(userId, "", T0)).toBe(false);
    expect(await isTrustedDevice(userId, "not a token!!", T0)).toBe(false);
  });

  it("expires at +61 days without use", async () => {
    const token = await trustDevice(userId, T0);
    expect(await isTrustedDevice(userId, token, day(61))).toBe(false);
  });

  it("extends when used: used at +30 days is trusted until +90 (exclusive)", async () => {
    const token = await trustDevice(userId, T0);
    expect(await isTrustedDevice(userId, token, day(30))).toBe(true);
    expect(await isTrustedDevice(userId, token, day(89))).toBe(true);
  });

  it("lapses once the extended window passes (+30 use, false at +91)", async () => {
    const token = await trustDevice(userId, T0);
    expect(await isTrustedDevice(userId, token, day(30))).toBe(true);
    expect(await isTrustedDevice(userId, token, day(91))).toBe(false);
  });

  it("untrustAllDevices clears the user's devices only", async () => {
    const token = await trustDevice(userId, T0);
    const otherToken = await trustDevice(otherId, T0);
    await untrustAllDevices(userId);
    expect(await isTrustedDevice(userId, token, day(1))).toBe(false);
    expect(await isTrustedDevice(otherId, otherToken, day(1))).toBe(true);
  });

  it("caps at 10 devices per user, dropping the oldest", async () => {
    const tokens: string[] = [];
    for (let i = 0; i < 11; i++) tokens.push(await trustDevice(userId, day(i)));
    expect(await prisma.trustedDevice.count({ where: { userId } })).toBe(10);
    expect(await isTrustedDevice(userId, tokens[0], day(12))).toBe(false);
    expect(await isTrustedDevice(userId, tokens[10], day(12))).toBe(true);
  });
});
