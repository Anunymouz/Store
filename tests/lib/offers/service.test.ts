import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { grantPlan } from "@/lib/entitlements";
import {
  createOffer, listOffersForRequest, offersSentToday, OfferError, updateOffer,
} from "@/lib/offers/service";
import { resetDb } from "../../helpers/db";

const NOW = new Date("2026-11-22T10:00:00Z");
const DAY = 86_400_000;
const input = { pricePesewas: 150000, note: "In stock, can deliver", availability: "Within 2 days" };
let buyerId: string, sellerId: string, seller2Id: string, categoryId: string, regionId: string;

async function mkRequest(by = buyerId, over: Record<string, unknown> = {}) {
  return prisma.request.create({
    data: {
      buyerId: by, title: "Sofa", categoryId, kind: "RETAIL", quantity: 2, regionId,
      condition: "NEW", neededBy: "THIS_WEEK", status: "OPEN",
      expiresAt: new Date(NOW.getTime() + 30 * DAY), createdAt: NOW, ...over,
    },
  });
}
async function code(p: Promise<unknown>) {
  try { await p; } catch (e) { return e instanceof OfferError ? e.code : `other:${(e as Error).message}`; }
  return "ok";
}

beforeEach(async () => {
  await resetDb();
  buyerId = (await prisma.user.create({ data: { phone: "+233244000001", name: "Kwame", roles: ["BUYER"] } })).id;
  sellerId = (await prisma.user.create({ data: { phone: "+233244000002", name: "Ama", roles: ["SELLER"] } })).id;
  seller2Id = (await prisma.user.create({ data: { phone: "+233244000003", roles: ["IMPORTER"] } })).id;
  categoryId = (await prisma.category.findFirstOrThrow({ where: { slug: "furniture" } })).id;
  regionId = (await prisma.region.findFirstOrThrow()).id;
});

describe("createOffer", () => {
  it("creates an offer, notifies the buyer and records OFFER_SENT", async () => {
    const r = await mkRequest();
    const o = await createOffer(sellerId, r.id, input, NOW);
    expect(o.createdAt).toEqual(NOW);
    const n = await prisma.notification.findMany({ where: { type: "NEW_OFFER" } });
    expect(n).toHaveLength(1);
    expect(n[0].userId).toBe(buyerId);
    const ev = await prisma.demandEvent.findMany({ where: { type: "OFFER_SENT" } });
    expect(ev[0]).toMatchObject({ actorKey: sellerId, requestId: r.id, categoryId, regionId, kind: "RETAIL", quantity: 2, pricePesewas: 150000 });
  });

  it("still returns the committed offer when demand recording fails", async () => {
    const r = await mkRequest();
    const spy = vi.spyOn(prisma.demandEvent, "create").mockRejectedValue(new Error("db hiccup"));
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const o = await createOffer(sellerId, r.id, input, NOW);
      expect(await prisma.offer.findUnique({ where: { id: o.id } })).not.toBeNull();
      expect(err).toHaveBeenCalled();
    } finally {
      spy.mockRestore();
      err.mockRestore();
    }
  });

  it("caps free sellers at 5 per UTC day and resets at 00:00 UTC", async () => {
    const reqs = await Promise.all([1, 2, 3, 4, 5, 6, 7].map(() => mkRequest()));
    const late = new Date("2026-11-22T23:59:59Z");
    for (let i = 0; i < 5; i++) await createOffer(sellerId, reqs[i].id, input, late);
    expect(await code(createOffer(sellerId, reqs[5].id, input, late))).toBe("daily_cap_reached");
    expect(await offersSentToday(sellerId, late)).toBe(5);
    const next = new Date("2026-11-23T00:00:00Z");
    expect(await offersSentToday(sellerId, next)).toBe(0);
    expect(await code(createOffer(sellerId, reqs[5].id, input, next))).toBe("ok");
  });

  it("lets a seller with an active grant send 20", async () => {
    await grantPlan(sellerId, "SELLER", "COMPLIMENTARY", new Date(NOW.getTime() - DAY), new Date(NOW.getTime() + DAY));
    const reqs = await Promise.all(Array.from({ length: 20 }, () => mkRequest()));
    for (const r of reqs) await createOffer(sellerId, r.id, input, NOW);
    expect(await offersSentToday(sellerId, NOW)).toBe(20);
  });

  it("enforces the cap under concurrency", async () => {
    const reqs = await Promise.all(Array.from({ length: 8 }, () => mkRequest()));
    const res = await Promise.all(reqs.map((r) => code(createOffer(sellerId, r.id, input, NOW))));
    expect(res.filter((c) => c === "ok")).toHaveLength(5);
    expect(res.filter((c) => c === "daily_cap_reached")).toHaveLength(3);
  });

  it("rejects duplicates, including concurrent ones", async () => {
    const r = await mkRequest();
    await createOffer(sellerId, r.id, input, NOW);
    expect(await code(createOffer(sellerId, r.id, input, NOW))).toBe("duplicate_offer");
    const r2 = await mkRequest();
    const res = await Promise.all([1, 2, 3].map(() => code(createOffer(seller2Id, r2.id, input, NOW))));
    expect(res.filter((c) => c === "ok")).toHaveLength(1);
    expect(res.filter((c) => c === "duplicate_offer")).toHaveLength(2);
  });

  it("rejects own request, buyer-only users and closed/expired requests", async () => {
    const own = await mkRequest(sellerId);
    expect(await code(createOffer(sellerId, own.id, input, NOW))).toBe("own_request");
    const r = await mkRequest();
    expect(await code(createOffer(buyerId, r.id, input, NOW))).toBe("not_seller");
    const expired = await mkRequest(buyerId, { expiresAt: new Date(NOW.getTime() - 1000) });
    expect(await code(createOffer(sellerId, expired.id, input, NOW))).toBe("request_closed");
    const closed = await mkRequest(buyerId, { status: "CLOSED" });
    expect(await code(createOffer(sellerId, closed.id, input, NOW))).toBe("request_closed");
    expect(await code(createOffer(sellerId, "nope", input, NOW))).toBe("other:not_found");
  });

  it("validates input", async () => {
    const r = await mkRequest();
    for (const bad of [
      { ...input, pricePesewas: 0 }, { ...input, pricePesewas: 10_000_000_01 }, { ...input, pricePesewas: 1.5 },
      { ...input, note: "" }, { ...input, note: "x".repeat(1001) },
      { ...input, availability: "" }, { ...input, availability: "x".repeat(121) },
      { ...input, photoIds: ["a", "b", "c", "d", "e"] },
    ]) expect(await code(createOffer(sellerId, r.id, bad, NOW))).toBe("invalid");
    const theirs = await prisma.image.create({ data: { ownerId: buyerId, path: "t.jpg", mime: "image/jpeg", bytes: 1 } });
    expect(await code(createOffer(sellerId, r.id, { ...input, photoIds: [theirs.id] }, NOW))).toBe("invalid");
  });
});

describe("updateOffer", () => {
  it("edits without consuming the cap and checks ownership/openness", async () => {
    const reqs = await Promise.all([1, 2, 3, 4, 5].map(() => mkRequest()));
    const offers = [];
    for (const r of reqs) offers.push(await createOffer(sellerId, r.id, input, NOW));
    const u = await updateOffer(offers[0].id, sellerId, { ...input, pricePesewas: 120000 }, NOW);
    expect(u.pricePesewas).toBe(120000);
    expect(await offersSentToday(sellerId, NOW)).toBe(5);
    expect(await prisma.offer.count()).toBe(5);
    await expect(updateOffer(offers[0].id, seller2Id, input, NOW)).rejects.toThrow("forbidden");
    await expect(updateOffer("nope", sellerId, input, NOW)).rejects.toThrow("not_found");
    expect(await code(updateOffer(offers[0].id, sellerId, { ...input, note: "" }, NOW))).toBe("invalid");
    expect(await code(updateOffer(offers[0].id, sellerId, input, new Date(NOW.getTime() + 31 * DAY)))).toBe("request_closed");
  });
});

describe("listOffersForRequest", () => {
  it("shows buyer all, seller own only, stranger none, without phones", async () => {
    const r = await mkRequest();
    await createOffer(sellerId, r.id, input, NOW);
    await createOffer(seller2Id, r.id, input, NOW);
    const all = await listOffersForRequest(r.id, buyerId);
    expect(all).toHaveLength(2);
    expect(all.find((o) => o.seller.id === seller2Id)!.seller.name).toBe("Seller");
    expect(all[0].seller.isVerified).toBe(false);
    expect(JSON.stringify(all)).not.toContain("+233");
    const mine = await listOffersForRequest(r.id, sellerId);
    expect(mine).toHaveLength(1);
    expect(mine[0].seller.id).toBe(sellerId);
    const stranger = await prisma.user.create({ data: { phone: "+233244000009", roles: ["SELLER"] } });
    expect(await listOffersForRequest(r.id, stranger.id)).toEqual([]);
  });

  it("maps photo urls", async () => {
    const r = await mkRequest();
    const img = await prisma.image.create({ data: { ownerId: sellerId, path: "p.jpg", mime: "image/jpeg", bytes: 1 } });
    await createOffer(sellerId, r.id, { ...input, photoIds: [img.id] }, NOW);
    expect((await listOffersForRequest(r.id, buyerId))[0].photos).toEqual([{ url: "/uploads/p.jpg" }]);
  });
});
