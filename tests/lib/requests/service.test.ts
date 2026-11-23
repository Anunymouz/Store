import { beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { prisma } from "@/lib/db";
import {
  closeRequest, createRequest, getPublicRequest, isOpen, listMyRequests, listRecentOpenRequests, markFulfilled, renewRequest,
} from "@/lib/requests/service";
import { resetDb } from "../../helpers/db";

const NOW = new Date("2026-11-22T10:00:00Z");
const DAY = 86_400_000;
let buyerId: string, otherId: string, base: Record<string, unknown>, regionId: string, otherTownId: string;

beforeEach(async () => {
  await resetDb();
  buyerId = (await prisma.user.create({ data: { phone: "+233244000001", name: "Kwame Mensah" } })).id;
  otherId = (await prisma.user.create({ data: { phone: "+233244000002", name: "Ama" } })).id;
  const cat = await prisma.category.findFirstOrThrow({ where: { slug: "furniture" } });
  const town = await prisma.town.findFirstOrThrow({ include: { region: true } });
  regionId = town.regionId;
  otherTownId = (await prisma.town.findFirstOrThrow({ where: { regionId: { not: regionId } } })).id;
  base = { title: "3 seater sofa", categoryId: cat.id, kind: "RETAIL", quantity: 1, regionId, townId: town.id, condition: "NEW", neededBy: "THIS_WEEK" };
});

describe("createRequest", () => {
  it("creates an OPEN request expiring in 30 days with one event", async () => {
    const onCreated = vi.fn(async () => undefined);
    const r = await createRequest(buyerId, { ...base, budgetMaxPesewas: 300000 }, NOW, { onCreated });
    expect(r.status).toBe("OPEN");
    expect(r.expiresAt.getTime()).toBe(NOW.getTime() + 30 * DAY);
    expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ id: r.id }));
    const ev = await prisma.demandEvent.findMany({ where: { type: "REQUEST_CREATED" } });
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ requestId: r.id, pricePesewas: 300000, regionId, kind: "RETAIL", quantity: 1 });
  });

  it("rejects invalid input", async () => {
    await expect(createRequest(buyerId, { ...base, quantity: 0 }, NOW)).rejects.toBeInstanceOf(ZodError);
    await expect(createRequest(buyerId, { ...base, budgetMinPesewas: 500000, budgetMaxPesewas: 300000 }, NOW)).rejects.toBeInstanceOf(ZodError);
    await expect(createRequest(buyerId, { ...base, title: "   " }, NOW)).rejects.toBeInstanceOf(ZodError);
    await expect(createRequest(buyerId, { ...base, townId: otherTownId }, NOW)).rejects.toBeInstanceOf(ZodError);
  });

  it("limits photos to 4 and requires ownership", async () => {
    const mk = (ownerId: string) => prisma.image.create({ data: { ownerId, path: `${Math.random()}.jpg`, mime: "image/jpeg", bytes: 1 } });
    const mine = await Promise.all([1, 2, 3, 4, 5].map(() => mk(buyerId)));
    await expect(createRequest(buyerId, { ...base, photoIds: mine.map((i) => i.id) }, NOW)).rejects.toBeInstanceOf(ZodError);
    const theirs = await mk(otherId);
    await expect(createRequest(buyerId, { ...base, photoIds: [theirs.id] }, NOW)).rejects.toBeInstanceOf(ZodError);
    const ok = await createRequest(buyerId, { ...base, photoIds: [mine[0].id] }, NOW);
    expect((await getPublicRequest(ok.id, NOW))?.photos).toEqual([{ url: `/uploads/${mine[0].path}` }]);
  });
});

describe("getPublicRequest", () => {
  it("exposes no buyer id or phone, first name only", async () => {
    const r = await createRequest(buyerId, base, NOW);
    const v = await getPublicRequest(r.id, NOW);
    const json = JSON.stringify(v);
    expect(json).not.toContain("+233244000001");
    expect(json).not.toContain(buyerId);
    expect(json).not.toContain("buyerId");
    expect(v?.buyerFirstName).toBe("Kwame");
    expect(v?.status).toBe("OPEN");
    expect(v?.offerCount).toBe(0);
  });
  it("falls back to Buyer and computes EXPIRED", async () => {
    await prisma.user.update({ where: { id: buyerId }, data: { name: null } });
    const r = await createRequest(buyerId, base, NOW);
    const v = await getPublicRequest(r.id, new Date(NOW.getTime() + 31 * DAY));
    expect(v?.buyerFirstName).toBe("Buyer");
    expect(v?.status).toBe("EXPIRED");
    expect(await getPublicRequest("nope", NOW)).toBeNull();
  });
});

describe("lifecycle", () => {
  it("isOpen", async () => {
    const r = await createRequest(buyerId, base, NOW);
    expect(isOpen(r, NOW)).toBe(true);
    expect(isOpen(r, new Date(NOW.getTime() + 31 * DAY))).toBe(false);
  });

  it("renew: owner only, only OPEN/EXPIRED", async () => {
    const r = await createRequest(buyerId, base, NOW);
    await expect(renewRequest(r.id, otherId, NOW)).rejects.toThrow("forbidden");
    await expect(renewRequest("nope", buyerId, NOW)).rejects.toThrow("not_found");
    const later = new Date(NOW.getTime() + 40 * DAY);
    const renewed = await renewRequest(r.id, buyerId, later);
    expect(renewed.status).toBe("OPEN");
    expect(renewed.expiresAt.getTime()).toBe(later.getTime() + 30 * DAY);
    await closeRequest(r.id, buyerId);
    await expect(renewRequest(r.id, buyerId, NOW)).rejects.toThrow("invalid_state");
  });

  it("close: owner only", async () => {
    const r = await createRequest(buyerId, base, NOW);
    await expect(closeRequest(r.id, otherId)).rejects.toThrow("forbidden");
    expect((await closeRequest(r.id, buyerId)).status).toBe("CLOSED");
  });

  it("fulfil records event and price; validates offer", async () => {
    const r = await createRequest(buyerId, base, NOW);
    const r2 = await createRequest(buyerId, base, NOW);
    const offer = await prisma.offer.create({ data: { requestId: r.id, sellerId: otherId, pricePesewas: 250000, note: "n", availability: "now" } });
    await expect(markFulfilled(r.id, otherId, {}, NOW)).rejects.toThrow("forbidden");
    await expect(markFulfilled(r2.id, buyerId, { offerId: offer.id }, NOW)).rejects.toThrow("invalid_offer");
    const f = await markFulfilled(r.id, buyerId, { offerId: offer.id }, NOW);
    expect(f).toMatchObject({ status: "FULFILLED", fulfilledOfferId: offer.id, fulfilledPricePesewas: 250000 });
    expect(await prisma.demandEvent.count({ where: { type: "REQUEST_FULFILLED", requestId: r.id } })).toBe(1);
    await expect(markFulfilled(r.id, buyerId, {}, NOW)).rejects.toThrow("invalid_state");
    const f2 = await markFulfilled(r2.id, buyerId, { pricePesewas: 100 }, NOW);
    expect(f2.fulfilledPricePesewas).toBe(100);
  });

  it.each([-1, 1.5, Number.NaN, 10_000_000_01])("fulfil rejects invalid price %s without changes", async (bad) => {
    const r = await createRequest(buyerId, base, NOW);
    const before = await prisma.demandEvent.count({ where: { type: "REQUEST_FULFILLED" } });
    await expect(markFulfilled(r.id, buyerId, { pricePesewas: bad }, NOW)).rejects.toBeInstanceOf(ZodError);
    expect(await prisma.request.findUniqueOrThrow({ where: { id: r.id } })).toMatchObject({ status: "OPEN", fulfilledPricePesewas: null });
    expect(await prisma.demandEvent.count({ where: { type: "REQUEST_FULFILLED" } })).toBe(before);
  });

  it("listMyRequests newest first with offerCount", async () => {
    const a = await createRequest(buyerId, base, NOW);
    const b = await createRequest(buyerId, base, new Date(NOW.getTime() + 1000));
    await createRequest(otherId, base, NOW);
    await prisma.offer.create({ data: { requestId: a.id, sellerId: otherId, pricePesewas: 1, note: "n", availability: "x" } });
    const list = await listMyRequests(buyerId);
    expect(list.map((x) => x.id)).toEqual([b.id, a.id]);
    expect(list.map((x) => x.offerCount)).toEqual([0, 1]);
    expect(list[0].region.name).toEqual(expect.any(String)); // the boards on /me/requests show the place
    expect(list[0]).toHaveProperty("town");
  });
});

describe("listRecentOpenRequests", () => {
  it("returns newest open, unexpired requests as public views, up to the limit", async () => {
    const old = await createRequest(buyerId, { ...base, title: "Old sofa" }, new Date(NOW.getTime() - 40 * DAY));
    const a = await createRequest(buyerId, { ...base, title: "Sofa A" }, new Date(NOW.getTime() - 2000));
    const b = await createRequest(buyerId, { ...base, title: "Sofa B" }, new Date(NOW.getTime() - 1000));
    const closed = await createRequest(buyerId, { ...base, title: "Closed" }, NOW);
    await closeRequest(closed.id, buyerId);
    const all = await listRecentOpenRequests(10, NOW);
    expect(all.map((r) => r.id)).toEqual([b.id, a.id]);
    expect(all.map((r) => r.id)).not.toContain(old.id);
    expect((await listRecentOpenRequests(1, NOW)).map((r) => r.id)).toEqual([b.id]);
    const json = JSON.stringify(all);
    expect(json).not.toContain("+233244000001");
    expect(json).not.toContain(buyerId);
    expect(all[0]).toMatchObject({ buyerFirstName: "Kwame", offerCount: 0 });
  });
});
