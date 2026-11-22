import type { GrantSource, Plan, PlanGrant } from "@prisma/client";
import { FREE_DAILY_OFFER_CAP } from "@/lib/config";
import { prisma } from "@/lib/db";

export type Entitlements = {
  plan: "NONE" | "SELLER" | "IMPORTER";
  dailyOfferCap: number | null;
  instantAlerts: boolean;
  dashboard: "NONE" | "SELLER" | "IMPORTER";
};

export async function getEntitlements(userId: string, now: Date = new Date()): Promise<Entitlements> {
  const grants = await prisma.planGrant.findMany({
    where: { userId, startsAt: { lte: now }, endsAt: { gt: now } },
    select: { plan: true },
  });
  const plan = grants.some((g) => g.plan === "IMPORTER") ? "IMPORTER" : grants.length > 0 ? "SELLER" : "NONE";
  if (plan === "NONE") {
    return { plan, dailyOfferCap: FREE_DAILY_OFFER_CAP, instantAlerts: false, dashboard: "NONE" };
  }
  return { plan, dailyOfferCap: null, instantAlerts: true, dashboard: plan };
}

export async function grantPlan(
  userId: string,
  plan: Plan,
  source: GrantSource,
  startsAt: Date,
  endsAt: Date,
): Promise<PlanGrant> {
  return prisma.planGrant.create({ data: { userId, plan, source, startsAt, endsAt } });
}
