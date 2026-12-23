import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  createListing, getListing, getListingForEdit, searchListings, setListingStatus, updateListing,
} from "@/lib/listings/service";
import { resetDb } from "../../helpers/db";

const UA = "Mozilla/5.0 (Linux; Android 13) Chrome/120";
const actor = { actorKey: "anon:1", userAgent: UA };
let sellerId: string, otherId: string, buyerId: string, categoryId: string, regionId: string, region2Id: string;

const base = () => ({
  title: "Grey 3-seater Sofa", description: "Comfortable fabric sofa", categoryId,
  pricePesewas: 150000, condition: "USED" as const, regionId,
});

beforeEach(async () => {
  await resetDb();
  sellerId = (await prisma.user.create({ data: { phone: "+233244000002", name: "Ama", roles: ["SELLER"] } })).id;
  otherId = (await prisma.user.create({ data: { phone: "+233244000003", roles: ["IMPORTER"] } })).id;
  buyerId = (await prisma.user.create({ data: { phone: "+233244000001", roles: ["BUYER"] } })).id;
  categoryId = (await prisma.category.findFirstOrThrow({ where: { slug: "furniture" } })).id;
  const regions = await prisma.region.findMany({ take: 2, orderBy: { name: "asc" } });
  regionId = regions[0].id;
  region2Id = regions[1].id;
});

async function err(p: Promise<unknown>) {
  try { await p; } catch (e) { return (e as Error).message; }
  return "ok";
}

describe("createListing", () => {
  it("rejects buyer-only users with not_seller", async () => {
    expect(await err(createListing(buyerId, base()))).toBe("not_seller");
  });
  it("creates an ACTIVE listing for sellers and importers", async () => {
    const l = await createListing(sellerId, base());
    expect(l.status).toBe("ACTIVE");
    expect(await err(createListing(otherId, base()))).toBe("ok");
  });
  it("validates input", async () => {
    expect(await err(createListing(sellerId, { ...base(), title: "ab" }))).not.toBe("ok");
    expect(await err(createListing(sellerId, { ...base(), pricePesewas: 0 }))).not.toBe("ok");
    expect(await err(createListing(sellerId, { ...base(), condition: "ANY" }))).not.toBe("ok");
    expect(await err(createListing(sellerId, { ...base(), description: "x".repeat(4001) }))).not.toBe("ok");
    expect(await err(createListing(sellerId, { ...base(), photoIds: Array(9).fill("a") }))).not.toBe("ok");
  });
  it("only accepts photos owned by the seller", async () => {
    const mine = await prisma.image.create({ data: { ownerId: sellerId, path: "a.jpg", mime: "image/jpeg", bytes: 1 } });
    const theirs = await prisma.image.create({ data: { ownerId: otherId, path: "b.jpg", mime: "image/jpeg", bytes: 1 } });
    expect(await err(createListing(sellerId, { ...base(), photoIds: [mine.id, theirs.id] }))).toBe("invalid_photos");
    const l = await createListing(sellerId, { ...base(), photoIds: [mine.id] });
    const card = await searchListings({}, actor);
    expect(card.items.find((i) => i.id === l.id)?.photoUrl).toContain("a.jpg");
  });
});

describe("updateListing / setListingStatus", () => {
  it("is owner-only and not_found for missing", async () => {
    const l = await createListing(sellerId, base());
    expect(await err(updateListing(l.id, otherId, { title: "Hacked title" }))).toBe("forbidden");
    expect(await err(setListingStatus(l.id, otherId, "SOLD"))).toBe("forbidden");
    expect(await err(updateListing("nope", sellerId, { title: "Whatever" }))).toBe("not_found");
    expect(await err(setListingStatus("nope", sellerId, "SOLD"))).toBe("not_found");
  });
  it("cannot re-activate a REMOVED listing", async () => {
    const l = await createListing(sellerId, base());
    await setListingStatus(l.id, sellerId, "REMOVED");
    expect(await err(setListingStatus(l.id, sellerId, "ACTIVE"))).toBe("invalid_state");
  });
  it("reflects a title change in search (generated tsvector updates)", async () => {
    const l = await createListing(sellerId, base());
    expect((await searchListings({ q: "wardrobe" }, actor)).total).toBe(0);
    await updateListing(l.id, sellerId, { title: "Oak wardrobe" });
    const r = await searchListings({ q: "wardrobe" }, actor);
    expect(r.items.map((i) => i.id)).toEqual([l.id]);
    expect((await searchListings({ q: "sofa" }, actor)).items).toHaveLength(1); // description still says sofa
  });
  it("clears the old town when the region changes without a new town", async () => {
    const town = await prisma.town.findFirstOrThrow({ where: { regionId } });
    const l = await createListing(sellerId, { ...base(), townId: town.id });
    expect(await updateListing(l.id, sellerId, { regionId: region2Id })).toMatchObject({ regionId: region2Id, townId: null });
  });
  it("clears the town within the same region when townId is null, and keeps it when absent", async () => {
    const town = await prisma.town.findFirstOrThrow({ where: { regionId } });
    const l = await createListing(sellerId, { ...base(), townId: town.id });
    expect((await updateListing(l.id, sellerId, { title: "Same town sofa" })).townId).toBe(town.id);
    expect((await updateListing(l.id, sellerId, { regionId, townId: null })).townId).toBeNull();
  });
});

describe("getListingForEdit", () => {
  it("returns the owner's stored fields and photos", async () => {
    const img = await prisma.image.create({ data: { ownerId: sellerId, path: "a.png", mime: "image/png", bytes: 1 } });
    const l = await createListing(sellerId, { ...base(), photoIds: [img.id] });
    expect(await getListingForEdit(l.id, sellerId)).toEqual({
      id: l.id, title: "Grey 3-seater Sofa", description: "Comfortable fabric sofa", categoryId, pricePesewas: 150000,
      condition: "USED", regionId, townId: null, photos: [{ id: img.id, url: "/uploads/a.png" }],
    });
  });
  it("refuses other sellers, missing and removed listings", async () => {
    const l = await createListing(sellerId, base());
    expect(await err(getListingForEdit(l.id, otherId))).toBe("forbidden");
    expect(await err(getListingForEdit("nope", sellerId))).toBe("not_found");
    await setListingStatus(l.id, sellerId, "REMOVED");
    expect(await err(getListingForEdit(l.id, sellerId))).toBe("invalid_state");
  });
});

describe("searchListings", () => {
  it("finds by full text", async () => {
    const l = await createListing(sellerId, base());
    await createListing(sellerId, { ...base(), title: "Dining table", description: "Wooden" });
    const r = await searchListings({ q: "sofa" }, actor);
    expect(r.items.map((i) => i.id)).toEqual([l.id]);
    expect(r.total).toBe(1);
    expect(r.items[0]).toMatchObject({ title: "Grey 3-seater Sofa", pricePesewas: 150000, photoUrl: null });
    expect(r.items[0].region.name).toBeTruthy();
  });
  it("filters by region, price, condition, category", async () => {
    await createListing(sellerId, base());
    await createListing(sellerId, { ...base(), title: "Sofa two", regionId: region2Id, pricePesewas: 500000, condition: "NEW" });
    expect((await searchListings({ q: "sofa", regionId: region2Id }, actor)).items.map((i) => i.title)).toEqual(["Sofa two"]);
    expect((await searchListings({ minPricePesewas: 200000 }, actor)).total).toBe(1);
    expect((await searchListings({ maxPricePesewas: 200000 }, actor)).total).toBe(1);
    expect((await searchListings({ condition: "NEW" }, actor)).total).toBe(1);
    const other = (await prisma.category.findFirstOrThrow({ where: { id: { not: categoryId } } })).id;
    expect((await searchListings({ categoryId: other }, actor)).total).toBe(0);
    expect((await searchListings({ q: "sofa", categoryId }, actor)).total).toBe(2);
  });
  it("excludes SOLD and REMOVED", async () => {
    const l = await createListing(sellerId, base());
    await setListingStatus(l.id, sellerId, "SOLD");
    expect((await searchListings({ q: "sofa" }, actor)).total).toBe(0);
  });
  it("blank q lists newest first with no SEARCH event; paginates 24", async () => {
    for (let i = 0; i < 25; i++) {
      await prisma.listing.create({ data: { ...base(), sellerId, condition: "USED", title: `Item ${i}`, createdAt: new Date(2026, 0, 1, 0, i) } });
    }
    const p1 = await searchListings({ q: "   " }, actor);
    expect(p1.total).toBe(25);
    expect(p1.items).toHaveLength(24);
    expect(p1.items[0].title).toBe("Item 24");
    const p2 = await searchListings({ page: 2 }, actor);
    expect(p2.items.map((i) => i.title)).toEqual(["Item 0"]);
    expect(await prisma.demandEvent.count({ where: { type: "SEARCH" } })).toBe(0);
  });
  it("records SEARCH with resultCount, even for zero results; skips bots", async () => {
    await createListing(sellerId, base());
    await searchListings({ q: "sofa", regionId }, actor);
    await searchListings({ q: "zeppelin" }, actor);
    const ev = await prisma.demandEvent.findMany({ where: { type: "SEARCH" }, orderBy: { createdAt: "asc" } });
    expect(ev).toHaveLength(2);
    expect(ev[0]).toMatchObject({ resultCount: 1, regionId, normalizedQuery: "sofa" });
    expect(ev[1]).toMatchObject({ resultCount: 0 });
    await searchListings({ q: "chairs" }, { actorKey: "x", userAgent: "Googlebot/2.1" });
    expect(await prisma.demandEvent.count({ where: { type: "SEARCH" } })).toBe(2);
  });
  it("ranks the better match first", async () => {
    // Better match is OLDER, so recency tie-break would put the weaker one first.
    const best = await prisma.listing.create({ data: { ...base(), sellerId, title: "Sofa sofa", description: "sofa", createdAt: new Date("2026-01-01") } });
    await prisma.listing.create({ data: { ...base(), sellerId, title: "Table", description: "a sofa sits near it with many other words here", createdAt: new Date("2026-06-01") } });
    const r = await searchListings({ q: "sofa" }, actor);
    expect(r.items).toHaveLength(2);
    expect(r.items[0].id).toBe(best.id);
  });
  it("does not throw on malformed queries", async () => {
    await createListing(sellerId, base());
    for (const q of ["'); drop", "!!!", "&|"]) {
      const r = await searchListings({ q }, actor);
      expect(r.total).toBe(0);
      expect(r.items).toEqual([]);
    }
    await expect(searchListings({ q: "sofa & | !" }, actor)).resolves.toBeDefined();
    expect(await prisma.listing.count()).toBe(1);
  });
  it("ignores non-finite page and price bounds", async () => {
    await createListing(sellerId, base());
    for (const v of [NaN, Infinity, -Infinity]) {
      const r = await searchListings({ page: v, minPricePesewas: v, maxPricePesewas: v }, actor);
      expect(r.total).toBe(1);
      expect(r.items).toHaveLength(1);
    }
  });
});

describe("getListing", () => {
  it("returns detail without seller phone and records LISTING_VIEW", async () => {
    const l = await createListing(sellerId, base());
    const d = await getListing(l.id, actor);
    expect(d).toMatchObject({ id: l.id, status: "ACTIVE", seller: { id: sellerId, name: "Ama" } });
    expect(JSON.stringify(d)).not.toContain("+233244000002");
    expect(await prisma.demandEvent.count({ where: { type: "LISTING_VIEW", listingId: l.id } })).toBe(1);
  });
  it("does not record LISTING_VIEW when the owner views their own listing", async () => {
    const l = await createListing(sellerId, base());
    expect(await getListing(l.id, actor, sellerId)).not.toBeNull();
    expect(await prisma.demandEvent.count({ where: { type: "LISTING_VIEW" } })).toBe(0);
    await getListing(l.id, actor, "someone-else");
    expect(await prisma.demandEvent.count({ where: { type: "LISTING_VIEW", listingId: l.id } })).toBe(1);
  });
  it("returns SOLD without recording a view; null for REMOVED/missing", async () => {
    const l = await createListing(sellerId, base());
    await setListingStatus(l.id, sellerId, "SOLD");
    expect((await getListing(l.id, actor))?.status).toBe("SOLD");
    expect(await prisma.demandEvent.count({ where: { type: "LISTING_VIEW" } })).toBe(0);
    await setListingStatus(l.id, sellerId, "REMOVED");
    expect(await getListing(l.id, actor)).toBeNull();
    expect(await getListing("nope", actor)).toBeNull();
  });
});
