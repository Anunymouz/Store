import { ZodError } from "zod";
import type { Prisma, Request } from "@prisma/client";
import { prisma } from "@/lib/db";
import { REQUEST_TTL_DAYS } from "@/lib/config";
import { recordDemandEvent } from "@/lib/demand/record";
import { LocalImageStore } from "@/lib/images/local";
import { notifyMatches } from "@/lib/matching/match";
import { createRequestSchema, pesewas } from "./schema";

const DAY_MS = 86_400_000;
const ttlFrom = (now: Date) => new Date(now.getTime() + REQUEST_TTL_DAYS * DAY_MS);

function fail(path: string, message: string): never {
  throw new ZodError([{ code: "custom", path: [path], message }]);
}

export type CreateRequestDeps = { onCreated?: (r: Request) => Promise<unknown> };

export async function createRequest(
  buyerId: string,
  input: unknown,
  now: Date = new Date(),
  deps: CreateRequestDeps = {},
  meta: { userAgent?: string | null } = {},
): Promise<Request> {
  const v = createRequestSchema.parse(input);

  const [category, region, town, photos] = await Promise.all([
    prisma.category.findUnique({ where: { id: v.categoryId }, select: { id: true } }),
    prisma.region.findUnique({ where: { id: v.regionId }, select: { id: true } }),
    v.townId ? prisma.town.findUnique({ where: { id: v.townId }, select: { regionId: true } }) : null,
    prisma.image.findMany({ where: { id: { in: v.photoIds }, ownerId: buyerId }, select: { id: true } }),
  ]);
  if (!category) fail("categoryId", "unknown category");
  if (!region) fail("regionId", "unknown region");
  if (v.townId && (!town || town.regionId !== v.regionId)) fail("townId", "town does not belong to region");
  if (new Set(photos.map((p) => p.id)).size !== new Set(v.photoIds).size) fail("photoIds", "photo not found or not yours");

  const request = await prisma.request.create({
    data: {
      buyerId,
      title: v.title,
      description: v.description || null,
      categoryId: v.categoryId,
      kind: v.kind,
      quantity: v.quantity,
      budgetMinPesewas: v.budgetMinPesewas,
      budgetMaxPesewas: v.budgetMaxPesewas,
      regionId: v.regionId,
      townId: v.townId,
      condition: v.condition,
      neededBy: v.neededBy,
      status: "OPEN",
      expiresAt: ttlFrom(now),
      createdAt: now,
      photos: { connect: [...new Set(v.photoIds)].map((id) => ({ id })) },
    },
  });

  await recordDemandEvent(
    {
      type: "REQUEST_CREATED",
      actorKey: buyerId,
      userAgent: meta.userAgent ?? "server",
      categoryId: request.categoryId,
      regionId: request.regionId,
      requestId: request.id,
      kind: request.kind,
      quantity: request.quantity,
      pricePesewas: request.budgetMaxPesewas ?? request.budgetMinPesewas ?? undefined,
    },
    now,
  );

  // A notification failure must never fail request creation.
  try {
    await (deps.onCreated ?? ((r) => notifyMatches(r.id)))(request);
  } catch (e) {
    console.error(`onCreated hook failed for request ${request.id}`, e);
  }
  return request;
}

export function isOpen(r: Pick<Request, "status" | "expiresAt">, now: Date = new Date()): boolean {
  return r.status === "OPEN" && r.expiresAt > now;
}

async function ownedRequest(requestId: string, buyerId: string): Promise<Request> {
  const r = await prisma.request.findUnique({ where: { id: requestId } });
  if (!r) throw new Error("not_found");
  if (r.buyerId !== buyerId) throw new Error("forbidden");
  return r;
}

export async function renewRequest(requestId: string, buyerId: string, now: Date = new Date()): Promise<Request> {
  const r = await ownedRequest(requestId, buyerId);
  if (r.status !== "OPEN" && r.status !== "EXPIRED") throw new Error("invalid_state");
  return prisma.request.update({ where: { id: requestId }, data: { status: "OPEN", expiresAt: ttlFrom(now) } });
}

export async function closeRequest(requestId: string, buyerId: string): Promise<Request> {
  await ownedRequest(requestId, buyerId);
  return prisma.request.update({ where: { id: requestId }, data: { status: "CLOSED" } });
}

export async function markFulfilled(
  requestId: string,
  buyerId: string,
  input: { offerId?: string; pricePesewas?: number },
  now: Date = new Date(),
): Promise<Request> {
  const checkedPrice = input.pricePesewas === undefined ? undefined : pesewas.parse(input.pricePesewas);
  const r = await ownedRequest(requestId, buyerId);
  if (r.status !== "OPEN") throw new Error("invalid_state");
  let price = checkedPrice;
  if (input.offerId) {
    const offer = await prisma.offer.findUnique({ where: { id: input.offerId } });
    if (!offer || offer.requestId !== requestId) throw new Error("invalid_offer");
    price ??= offer.pricePesewas;
  }
  const updated = await prisma.request.update({
    where: { id: requestId },
    data: { status: "FULFILLED", fulfilledOfferId: input.offerId ?? null, fulfilledPricePesewas: price ?? null },
  });
  await recordDemandEvent(
    {
      type: "REQUEST_FULFILLED",
      actorKey: buyerId,
      userAgent: "server",
      categoryId: r.categoryId,
      regionId: r.regionId,
      requestId: r.id,
      kind: r.kind,
      quantity: r.quantity,
      pricePesewas: price,
    },
    now,
  );
  return updated;
}

export type PublicRequestView = {
  id: string;
  title: string;
  description: string | null;
  category: { slug: string; name: string };
  kind: "RETAIL" | "WHOLESALE";
  quantity: number;
  budgetMinPesewas: number | null;
  budgetMaxPesewas: number | null;
  region: { name: string };
  town: { name: string } | null;
  condition: "NEW" | "USED" | "ANY";
  neededBy: "ASAP" | "THIS_WEEK" | "THIS_MONTH" | "FLEXIBLE";
  status: "OPEN" | "FULFILLED" | "EXPIRED" | "CLOSED";
  photos: { url: string }[];
  buyerFirstName: string;
  offerCount: number;
  createdAt: Date;
};

export const publicRequestSelect = {
  id: true,
  title: true,
  description: true,
  kind: true,
  quantity: true,
  budgetMinPesewas: true,
  budgetMaxPesewas: true,
  condition: true,
  neededBy: true,
  status: true,
  expiresAt: true,
  createdAt: true,
  category: { select: { slug: true, name: true } },
  region: { select: { name: true } },
  town: { select: { name: true } },
  photos: { select: { path: true }, orderBy: { createdAt: "asc" } },
  buyer: { select: { name: true } },
  _count: { select: { offers: true } },
} satisfies Prisma.RequestSelect;

export type PublicRequestRow = Prisma.RequestGetPayload<{ select: typeof publicRequestSelect }>;

export function toPublicRequestView(r: PublicRequestRow, now: Date = new Date()): PublicRequestView {
  const store = new LocalImageStore();
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    category: r.category,
    kind: r.kind,
    quantity: r.quantity,
    budgetMinPesewas: r.budgetMinPesewas,
    budgetMaxPesewas: r.budgetMaxPesewas,
    region: r.region,
    town: r.town,
    condition: r.condition,
    neededBy: r.neededBy,
    status: r.status === "OPEN" && r.expiresAt <= now ? "EXPIRED" : r.status,
    photos: r.photos.map((p) => ({ url: store.url(p.path) })),
    buyerFirstName: r.buyer.name?.trim().split(/\s+/)[0] || "Buyer",
    offerCount: r._count.offers,
    createdAt: r.createdAt,
  };
}

export async function getPublicRequest(id: string, now: Date = new Date()): Promise<PublicRequestView | null> {
  const r = await prisma.request.findUnique({ where: { id }, select: publicRequestSelect });
  return r ? toPublicRequestView(r, now) : null;
}

export async function listMyRequests(buyerId: string) {
  const rows = await prisma.request.findMany({
    where: { buyerId },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { offers: true } }, region: { select: { name: true } }, town: { select: { name: true } } },
  });
  return rows.map(({ _count, ...r }) => ({ ...r, offerCount: _count.offers }));
}

/** Newest open, unexpired requests for the home "What buyers need" panel. */
export async function listRecentOpenRequests(limit: number, now: Date = new Date()): Promise<PublicRequestView[]> {
  const rows = await prisma.request.findMany({
    where: { status: "OPEN", expiresAt: { gt: now } },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    take: Math.max(1, Math.min(50, Math.floor(limit))),
    select: publicRequestSelect,
  });
  return rows.map((r) => toPublicRequestView(r, now));
}
