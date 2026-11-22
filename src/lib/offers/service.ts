import { z } from "zod";
import { Prisma, type Offer } from "@prisma/client";
import { prisma } from "@/lib/db";
import { MAX_PHOTOS_OFFER } from "@/lib/config";
import { recordDemandEvent } from "@/lib/demand/record";
import { getEntitlements } from "@/lib/entitlements";
import { LocalImageStore } from "@/lib/images/local";
import { pesewas } from "@/lib/requests/schema";
import { isOpen } from "@/lib/requests/service";

export type OfferErrorCode =
  | "not_seller"
  | "own_request"
  | "request_closed"
  | "duplicate_offer"
  | "daily_cap_reached"
  | "invalid";

export class OfferError extends Error {
  constructor(public code: OfferErrorCode) {
    super(code);
    this.name = "OfferError";
  }
}

const offerSchema = z.object({
  pricePesewas: pesewas.min(1),
  note: z.string().trim().min(1).max(1000),
  availability: z.string().trim().min(1).max(120),
  photoIds: z.array(z.string().min(1)).max(MAX_PHOTOS_OFFER).default([]),
});

export type OfferInput = { pricePesewas: number; note: string; availability: string; photoIds?: string[] };

export type OfferView = {
  id: string;
  pricePesewas: number;
  note: string;
  availability: string;
  photos: { url: string }[];
  seller: { id: string; name: string; isVerified: false };
  createdAt: Date;
};

const DAY_MS = 86_400_000;

function utcDay(now: Date): { start: Date; end: Date } {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return { start, end: new Date(start.getTime() + DAY_MS) };
}

function parseInput(input: unknown) {
  const r = offerSchema.safeParse(input);
  if (!r.success) throw new OfferError("invalid");
  return { ...r.data, photoIds: [...new Set(r.data.photoIds)] };
}

async function assertOwnPhotos(sellerId: string, photoIds: string[]): Promise<void> {
  if (photoIds.length === 0) return;
  const found = await prisma.image.count({ where: { id: { in: photoIds }, ownerId: sellerId } });
  if (found !== photoIds.length) throw new OfferError("invalid");
}

export async function offersSentToday(sellerId: string, now: Date = new Date()): Promise<number> {
  const { start, end } = utcDay(now);
  return prisma.offer.count({ where: { sellerId, createdAt: { gte: start, lt: end } } });
}

export async function createOffer(
  sellerId: string,
  requestId: string,
  input: OfferInput,
  now: Date = new Date(),
): Promise<Offer> {
  const v = parseInput(input);

  const seller = await prisma.user.findUnique({ where: { id: sellerId }, select: { roles: true } });
  if (!seller || !(seller.roles.includes("SELLER") || seller.roles.includes("IMPORTER"))) {
    throw new OfferError("not_seller");
  }

  const request = await prisma.request.findUnique({ where: { id: requestId } });
  if (!request) throw new Error("not_found");
  if (request.buyerId === sellerId) throw new OfferError("own_request");
  if (!isOpen(request, now)) throw new OfferError("request_closed");

  await assertOwnPhotos(sellerId, v.photoIds);

  const { dailyOfferCap } = await getEntitlements(sellerId, now);
  const { start, end } = utcDay(now);

  let offer: Offer;
  try {
    offer = await prisma.$transaction(async (tx) => {
      // Serialize this seller's offer creation so the cap check cannot race.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${sellerId}))`;

      const existing = await tx.offer.findUnique({
        where: { requestId_sellerId: { requestId, sellerId } },
        select: { id: true },
      });
      if (existing) throw new OfferError("duplicate_offer");

      if (dailyOfferCap !== null) {
        const sent = await tx.offer.count({ where: { sellerId, createdAt: { gte: start, lt: end } } });
        if (sent >= dailyOfferCap) throw new OfferError("daily_cap_reached");
      }

      const created = await tx.offer.create({
        data: {
          requestId,
          sellerId,
          pricePesewas: v.pricePesewas,
          note: v.note,
          availability: v.availability,
          createdAt: now,
          photos: { connect: v.photoIds.map((id) => ({ id })) },
        },
      });
      await tx.notification.create({
        data: {
          userId: request.buyerId,
          type: "NEW_OFFER",
          payload: { requestId, offerId: created.id, requestTitle: request.title, pricePesewas: v.pricePesewas },
          createdAt: now,
        },
      });
      return created;
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new OfferError("duplicate_offer");
    }
    throw e;
  }

  // Best-effort: the offer is already committed, so a failure here must not fail createOffer.
  try {
    await recordDemandEvent(
      {
        type: "OFFER_SENT",
        actorKey: sellerId,
        userAgent: "server",
        requestId,
        categoryId: request.categoryId,
        regionId: request.regionId,
        kind: request.kind,
        quantity: request.quantity,
        pricePesewas: v.pricePesewas,
      },
      now,
    );
  } catch (e) {
    console.error("demand recording failed (OFFER_SENT)", e);
  }
  return offer;
}

export async function updateOffer(
  offerId: string,
  sellerId: string,
  input: OfferInput,
  now: Date = new Date(),
): Promise<Offer> {
  const offer = await prisma.offer.findUnique({ where: { id: offerId }, include: { request: true } });
  if (!offer) throw new Error("not_found");
  if (offer.sellerId !== sellerId) throw new Error("forbidden");
  const v = parseInput(input);
  if (!isOpen(offer.request, now)) throw new OfferError("request_closed");
  await assertOwnPhotos(sellerId, v.photoIds);

  return prisma.offer.update({
    where: { id: offerId },
    data: {
      pricePesewas: v.pricePesewas,
      note: v.note,
      availability: v.availability,
      photos: { set: v.photoIds.map((id) => ({ id })) },
    },
  });
}

export async function listOffersForRequest(requestId: string, viewerId: string): Promise<OfferView[]> {
  const request = await prisma.request.findUnique({ where: { id: requestId }, select: { buyerId: true } });
  if (!request) return [];
  const isBuyer = request.buyerId === viewerId;
  const offers = await prisma.offer.findMany({
    where: isBuyer ? { requestId } : { requestId, sellerId: viewerId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    include: {
      photos: { select: { path: true }, orderBy: { createdAt: "asc" } },
      seller: { select: { id: true, name: true } },
    },
  });
  const store = new LocalImageStore();
  return offers.map((o) => ({
    id: o.id,
    pricePesewas: o.pricePesewas,
    note: o.note,
    availability: o.availability,
    photos: o.photos.map((p) => ({ url: store.url(p.path) })),
    seller: { id: o.seller.id, name: o.seller.name ?? "Seller", isVerified: false as const },
    createdAt: o.createdAt,
  }));
}
