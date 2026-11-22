import type { DemandEventType, RequestKind } from "@prisma/client";
import { prisma } from "@/lib/db";
import { DEMAND_DEDUPE_HOURS } from "@/lib/config";

export type DemandEventInput = {
  type: DemandEventType;
  actorKey: string;
  userAgent?: string | null;
  categoryId?: string | null;
  regionId?: string | null;
  query?: string;
  resultCount?: number;
  requestId?: string;
  listingId?: string;
  kind?: RequestKind;
  quantity?: number;
  pricePesewas?: number;
};

export function normalizeQuery(q: string): string {
  return q
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function isLikelyBot(userAgent: string | null): boolean {
  if (!userAgent || !userAgent.trim()) return true;
  return /\bbot\b|bot\/|crawler|spider|preview|facebookexternalhit|whatsapp/i.test(userAgent);
}

export async function recordDemandEvent(
  e: DemandEventInput,
  now: Date = new Date(),
): Promise<{ recorded: boolean }> {
  if (isLikelyBot(e.userAgent ?? null)) return { recorded: false };

  const since = new Date(now.getTime() - DEMAND_DEDUPE_HOURS * 3_600_000);
  let normalizedQuery: string | undefined;

  if (e.type === "SEARCH") {
    normalizedQuery = normalizeQuery(e.query ?? "");
    if (!normalizedQuery) return { recorded: false };
    const dup = await prisma.demandEvent.findFirst({
      where: {
        type: "SEARCH",
        actorKey: e.actorKey,
        normalizedQuery,
        categoryId: e.categoryId ?? null,
        regionId: e.regionId ?? null,
        createdAt: { gt: since },
      },
      select: { id: true },
    });
    if (dup) return { recorded: false };
  } else if ((e.type === "LISTING_VIEW" || e.type === "LISTING_SAVE") && e.listingId) {
    const dup = await prisma.demandEvent.findFirst({
      where: { type: e.type, actorKey: e.actorKey, listingId: e.listingId, createdAt: { gt: since } },
      select: { id: true },
    });
    if (dup) return { recorded: false };
  }

  await prisma.demandEvent.create({
    data: {
      type: e.type,
      actorKey: e.actorKey,
      categoryId: e.categoryId ?? null,
      regionId: e.regionId ?? null,
      query: e.query,
      normalizedQuery,
      resultCount: e.resultCount,
      requestId: e.requestId,
      listingId: e.listingId,
      kind: e.kind,
      quantity: e.quantity,
      pricePesewas: e.pricePesewas,
      createdAt: now,
    },
  });
  return { recorded: true };
}
