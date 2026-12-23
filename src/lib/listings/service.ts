import { Prisma, type Listing, type ListingStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { MAX_PHOTOS_LISTING } from "@/lib/config";
import { LocalImageStore } from "@/lib/images/local";
import { pesewas } from "@/lib/requests/schema";
import { recordDemandEvent } from "@/lib/demand/record";

export const PAGE_SIZE = 24;

const fields = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(4000),
  categoryId: z.string().min(1),
  pricePesewas: pesewas.min(1),
  condition: z.enum(["NEW", "USED"]),
  regionId: z.string().min(1),
  townId: z.string().min(1).optional(),
  photoIds: z.array(z.string().min(1)).max(MAX_PHOTOS_LISTING),
});
// Defaults live on the create schema only: .partial() would otherwise apply
// them on update and silently overwrite stored values.
const createSchema = fields.extend({
  description: fields.shape.description.default(""),
  photoIds: fields.shape.photoIds.default([]),
});
// On update, `townId: null` clears the town; leaving it out keeps it.
const updateSchema = fields.extend({ townId: fields.shape.townId.nullable() }).partial();

export type ListingCard = {
  id: string;
  title: string;
  pricePesewas: number;
  region: { name: string };
  town: { name: string } | null;
  photoUrl: string | null;
  createdAt: Date;
};

export type SearchParams = {
  q?: string;
  categoryId?: string;
  regionId?: string;
  minPricePesewas?: number;
  maxPricePesewas?: number;
  condition?: "NEW" | "USED";
  page?: number;
};
export type Actor = { actorKey: string; userAgent: string | null };

async function assertRefs(
  sellerId: string,
  v: { categoryId?: string; regionId?: string; townId?: string | null; photoIds?: string[] },
  current?: { regionId: string; townId: string | null },
) {
  const [category, region, photos] = await Promise.all([
    v.categoryId ? prisma.category.findUnique({ where: { id: v.categoryId }, select: { id: true } }) : true,
    v.regionId ? prisma.region.findUnique({ where: { id: v.regionId }, select: { id: true } }) : true,
    v.photoIds?.length ? prisma.image.count({ where: { id: { in: v.photoIds }, ownerId: sellerId } }) : 0,
  ]);
  if (!category) throw new Error("invalid_category");
  if (!region) throw new Error("invalid_region");
  if (v.photoIds && photos !== v.photoIds.length) throw new Error("invalid_photos");
  const regionId = v.regionId ?? current?.regionId;
  const townId = v.townId === undefined ? current?.townId : v.townId;
  if (townId) {
    const town = await prisma.town.findUnique({ where: { id: townId }, select: { regionId: true } });
    if (!town || town.regionId !== regionId) throw new Error("invalid_town");
  }
}

export async function createListing(sellerId: string, input: unknown): Promise<Listing> {
  const seller = await prisma.user.findUnique({ where: { id: sellerId }, select: { roles: true } });
  if (!seller || !(seller.roles.includes("SELLER") || seller.roles.includes("IMPORTER"))) {
    throw new Error("not_seller");
  }
  const { photoIds, ...v } = createSchema.parse(input);
  await assertRefs(sellerId, { ...v, photoIds });
  return prisma.listing.create({
    data: { ...v, sellerId, photos: { connect: photoIds.map((id) => ({ id })) } },
  });
}

async function ownedListing(id: string, sellerId: string) {
  const l = await prisma.listing.findUnique({ where: { id } });
  if (!l) throw new Error("not_found");
  if (l.sellerId !== sellerId) throw new Error("forbidden");
  return l;
}

/** What the edit form starts from. Throws the same codes as updateListing for a listing the seller can't edit. */
export async function getListingForEdit(id: string, sellerId: string) {
  const { status } = await ownedListing(id, sellerId);
  if (status === "REMOVED") throw new Error("invalid_state");
  const { photos, ...l } = await prisma.listing.findUniqueOrThrow({
    where: { id },
    select: {
      id: true, title: true, description: true, categoryId: true, pricePesewas: true, condition: true, regionId: true, townId: true,
      photos: { select: { id: true, path: true }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
    },
  });
  const store = new LocalImageStore();
  return { ...l, photos: photos.map((p) => ({ id: p.id, url: store.url(p.path) })) };
}

export async function updateListing(id: string, sellerId: string, input: unknown): Promise<Listing> {
  const current = await ownedListing(id, sellerId);
  if (current.status === "REMOVED") throw new Error("invalid_state");
  const { photoIds, ...v } = updateSchema.parse(input);
  // Changing the region without a town clears a town from the old region.
  if (v.regionId !== undefined && v.regionId !== current.regionId && v.townId === undefined) v.townId = null;
  await assertRefs(sellerId, { ...v, photoIds }, current);
  return prisma.listing.update({
    where: { id },
    data: {
      ...v,
      ...(photoIds ? { photos: { set: photoIds.map((pid) => ({ id: pid })) } } : {}),
    },
  });
}

export async function setListingStatus(id: string, sellerId: string, status: ListingStatus): Promise<Listing> {
  const current = await ownedListing(id, sellerId);
  if (current.status === "REMOVED") throw new Error("invalid_state");
  return prisma.listing.update({ where: { id }, data: { status } });
}

export async function searchListings(
  params: SearchParams,
  actor: Actor,
): Promise<{ items: ListingCard[]; total: number }> {
  const q = params.q?.trim() ?? "";
  const page = Number.isFinite(params.page) ? Math.max(1, Math.floor(params.page as number)) : 1;
  const minPrice = Number.isFinite(params.minPricePesewas) ? Math.floor(params.minPricePesewas as number) : undefined;
  const maxPrice = Number.isFinite(params.maxPricePesewas) ? Math.floor(params.maxPricePesewas as number) : undefined;

  const conds: Prisma.Sql[] = [Prisma.sql`"status" = 'ACTIVE'`];
  if (q) conds.push(Prisma.sql`"searchVector" @@ websearch_to_tsquery('simple', ${q})`);
  if (params.categoryId) conds.push(Prisma.sql`"categoryId" = ${params.categoryId}`);
  if (params.regionId) conds.push(Prisma.sql`"regionId" = ${params.regionId}`);
  if (minPrice !== undefined) conds.push(Prisma.sql`"pricePesewas" >= ${minPrice}`);
  if (maxPrice !== undefined) conds.push(Prisma.sql`"pricePesewas" <= ${maxPrice}`);
  if (params.condition) conds.push(Prisma.sql`"condition" = ${params.condition}::"Condition"`);
  const where = Prisma.join(conds, " AND ");
  const order = q
    ? Prisma.sql`ts_rank("searchVector", websearch_to_tsquery('simple', ${q})) DESC, "createdAt" DESC, "id"`
    : Prisma.sql`"createdAt" DESC, "id"`;

  const [rows, counts] = await Promise.all([
    prisma.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Listing" WHERE ${where}
      ORDER BY ${order} LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
    prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM "Listing" WHERE ${where}`,
  ]);
  const total = Number(counts[0]?.n ?? 0);
  const ids = rows.map((r) => r.id);

  const found = ids.length
    ? await prisma.listing.findMany({
        where: { id: { in: ids } },
        select: {
          id: true, title: true, pricePesewas: true, townId: true, createdAt: true,
          region: { select: { name: true } },
          town: { select: { name: true } },
          photos: { select: { path: true }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 1 },
        },
      })
    : [];
  const byId = new Map(found.map((l) => [l.id, l]));
  const store = new LocalImageStore();
  const items: ListingCard[] = ids.flatMap((id) => {
    const l = byId.get(id);
    if (!l) return [];
    return [{
      id: l.id,
      title: l.title,
      pricePesewas: l.pricePesewas,
      region: l.region,
      town: l.town,
      photoUrl: l.photos[0] ? store.url(l.photos[0].path) : null,
      createdAt: l.createdAt,
    }];
  });

  if (q) {
    try {
      await recordDemandEvent({
        type: "SEARCH",
        actorKey: actor.actorKey,
        userAgent: actor.userAgent,
        query: q,
        resultCount: total,
        categoryId: params.categoryId,
        regionId: params.regionId,
      });
    } catch (e) {
      console.error("demand recording failed (SEARCH)", e);
    }
  }
  return { items, total };
}

/** `viewerId` is the signed-in viewer, if any: an owner looking at their own listing is not demand. */
export async function getListing(id: string, actor: Actor, viewerId?: string) {
  const l = await prisma.listing.findUnique({
    where: { id },
    select: {
      id: true, title: true, description: true, pricePesewas: true, condition: true, status: true,
      categoryId: true, regionId: true, townId: true, createdAt: true,
      region: { select: { name: true } },
      town: { select: { name: true } },
      category: { select: { name: true } },
      seller: { select: { id: true, name: true } },
      photos: { select: { id: true, path: true }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
    },
  });
  if (!l || l.status === "REMOVED") return null;

  if (l.status === "ACTIVE" && viewerId !== l.seller.id) {
    try {
      await recordDemandEvent({
        type: "LISTING_VIEW",
        actorKey: actor.actorKey,
        userAgent: actor.userAgent,
        listingId: l.id,
        categoryId: l.categoryId,
        regionId: l.regionId,
      });
    } catch (e) {
      console.error("demand recording failed (LISTING_VIEW)", e);
    }
  }
  const store = new LocalImageStore();
  const { photos, ...rest } = l;
  return { ...rest, photos: photos.map((p) => ({ id: p.id, url: store.url(p.path) })) };
}
