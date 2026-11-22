import { beforeEach, describe, expect, it } from "vitest";
import { getEntitlements, grantPlan } from "@/lib/entitlements";
import { FREE_DAILY_OFFER_CAP } from "@/lib/config";
import { prisma } from "@/lib/db";
import { resetDb } from "../helpers/db";

const NOW = new Date("2026-06-10T12:00:00Z");
const day = (n: number) => new Date(NOW.getTime() + n * 86_400_000);

describe("entitlements", () => {
  let userId: string;
  beforeEach(async () => {
    await resetDb();
    userId = (await prisma.user.create({ data: { phone: "+233244123456" } })).id;
  });

  it("no grant gives the free tier", async () => {
    expect(await getEntitlements(userId, NOW)).toEqual({
      plan: "NONE", dailyOfferCap: FREE_DAILY_OFFER_CAP, instantAlerts: false, dashboard: "NONE",
    });
    expect(FREE_DAILY_OFFER_CAP).toBe(5);
  });

  it("active complimentary importer grant", async () => {
    await grantPlan(userId, "IMPORTER", "COMPLIMENTARY", day(-1), day(1));
    expect(await getEntitlements(userId, NOW)).toEqual({
      plan: "IMPORTER", dailyOfferCap: null, instantAlerts: true, dashboard: "IMPORTER",
    });
  });

  it("expired grant is NONE; endsAt is exclusive; startsAt is inclusive", async () => {
    await grantPlan(userId, "SELLER", "PAID", day(-10), day(-1));
    expect((await getEntitlements(userId, NOW)).plan).toBe("NONE");
    expect((await getEntitlements(userId, day(-1))).plan).toBe("NONE");
    expect((await getEntitlements(userId, day(-10))).plan).toBe("SELLER");
  });

  it("future grant is not active", async () => {
    await grantPlan(userId, "SELLER", "PAID", day(1), day(5));
    expect((await getEntitlements(userId, NOW)).plan).toBe("NONE");
  });

  it("IMPORTER beats SELLER when both active", async () => {
    await grantPlan(userId, "SELLER", "PAID", day(-1), day(10));
    await grantPlan(userId, "IMPORTER", "COMPLIMENTARY", day(-1), day(2));
    expect((await getEntitlements(userId, NOW)).plan).toBe("IMPORTER");
  });
});
