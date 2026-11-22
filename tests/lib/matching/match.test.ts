import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { findRecipients, listMatchingOpenRequests, notifyMatches } from "@/lib/matching/match";
import { listNotifications, markNotificationsRead } from "@/lib/notifications/service";
import { createRequest, getPublicRequest } from "@/lib/requests/service";
import { resetDb } from "../../helpers/db";

const NOW = new Date("2026-11-22T10:00:00Z");
const DAY = 86_400_000;
let buyerId: string, categoryId: string, ashanti: string, accra: string, northern: string;

const mkUser = (n: number, roles: ("BUYER" | "SELLER" | "IMPORTER")[]) =>
  prisma.user.create({ data: { phone: `+2332440001${String(n).padStart(2, "0")}`, name: `User ${n}`, roles } }).then((u) => u.id);
const cover = (userId: string, regionId: string | null, bulk = false) =>
  prisma.sellerCoverage.create({ data: { userId, categoryId, regionId, bulk } });
const mkReq = (over: Record<string, unknown> = {}) =>
  prisma.request.create({
    data: {
      buyerId, title: "Sofa", categoryId, kind: "RETAIL", quantity: 1, regionId: ashanti, condition: "NEW",
      neededBy: "ASAP", status: "OPEN", expiresAt: new Date(NOW.getTime() + 30 * DAY), createdAt: NOW, ...over,
    } as never,
  });

beforeEach(async () => {
  await resetDb();
  buyerId = await mkUser(1, ["BUYER", "SELLER"]);
  categoryId = (await prisma.category.findFirstOrThrow({ where: { slug: "furniture" } })).id;
  const id = async (name: string) => (await prisma.region.findFirstOrThrow({ where: { name } })).id;
  [ashanti, accra, northern] = [await id("Ashanti"), await id("Greater Accra"), await id("Northern")];
});

describe("findRecipients", () => {
  it("RETAIL: matches region or null region, not other regions", async () => {
    const inAshanti = await mkUser(2, ["SELLER"]);
    const everywhere = await mkUser(3, ["SELLER"]);
    const inAccra = await mkUser(4, ["SELLER"]);
    await cover(inAshanti, ashanti); await cover(everywhere, null); await cover(inAccra, accra);
    const ashantiReq = await mkReq();
    const accraReq = await mkReq({ regionId: accra });
    expect((await findRecipients(ashantiReq)).sort()).toEqual([inAshanti, everywhere].sort());
    expect((await findRecipients(accraReq)).sort()).toEqual([inAccra, everywhere].sort());
  });

  it("RETAIL: ignores users without seller/importer role and other categories", async () => {
    const buyerOnly = await mkUser(2, ["BUYER"]);
    const other = await mkUser(3, ["SELLER"]);
    await cover(buyerOnly, ashanti);
    const cat2 = await prisma.category.findFirstOrThrow({ where: { id: { not: categoryId } } });
    await prisma.sellerCoverage.create({ data: { userId: other, categoryId: cat2.id, regionId: ashanti } });
    expect(await findRecipients(await mkReq())).toEqual([]);
  });

  it("WHOLESALE: importers any region; bulk sellers only in region/null; non-bulk excluded", async () => {
    const importer = await mkUser(2, ["IMPORTER"]);
    const plain = await mkUser(3, ["SELLER"]);
    const bulkSame = await mkUser(4, ["SELLER"]);
    const bulkOther = await mkUser(5, ["SELLER"]);
    const bulkNull = await mkUser(6, ["SELLER"]);
    await cover(importer, accra); await cover(plain, northern); await cover(bulkSame, northern, true);
    await cover(bulkOther, accra, true); await cover(bulkNull, null, true);
    const req = await mkReq({ kind: "WHOLESALE", regionId: northern });
    expect((await findRecipients(req)).sort()).toEqual([importer, bulkSame, bulkNull].sort());
  });

  it("never returns the buyer and returns each user once", async () => {
    await cover(buyerId, ashanti);
    const multi = await mkUser(2, ["SELLER", "IMPORTER"]);
    await cover(multi, ashanti); await cover(multi, null);
    expect(await findRecipients(await mkReq())).toEqual([multi]);
  });
});

describe("notifyMatches", () => {
  it("creates one NEW_REQUEST notification per recipient and returns the count", async () => {
    const a = await mkUser(2, ["SELLER"]); const b = await mkUser(3, ["SELLER"]);
    await cover(a, ashanti); await cover(b, null); await cover(b, ashanti);
    const req = await mkReq();
    expect(await notifyMatches(req.id)).toBe(2);
    const rows = await prisma.notification.findMany({ where: { userId: { in: [a, b] } } });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ type: "NEW_REQUEST", readAt: null });
    expect(rows[0].payload).toEqual({ requestId: req.id, title: "Sofa", regionName: "Ashanti", kind: "RETAIL" });
  });

  it("createRequest notifies by default and survives a failing hook", async () => {
    const a = await mkUser(2, ["SELLER"]);
    await cover(a, ashanti);
    const input = { title: "Sofa", categoryId, kind: "RETAIL", quantity: 1, regionId: ashanti, condition: "NEW", neededBy: "ASAP" };
    await createRequest(buyerId, input, NOW);
    expect(await prisma.notification.count({ where: { userId: a } })).toBe(1);

    const boom = vi.fn(async () => { throw new Error("boom"); });
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const r = await createRequest(buyerId, input, NOW, { onCreated: boom });
    expect(boom).toHaveBeenCalled();
    expect(await prisma.request.findUnique({ where: { id: r.id } })).not.toBeNull();
    expect(spy).toHaveBeenCalledWith(expect.stringContaining(r.id), expect.objectContaining({ message: "boom" }));
    spy.mockRestore();
  });

  it("default hook swallows notifyMatches failures", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const mod = await import("@/lib/matching/match");
    const failing = vi.spyOn(mod, "notifyMatches").mockRejectedValueOnce(new Error("db down"));
    const input = { title: "Sofa", categoryId, kind: "RETAIL", quantity: 1, regionId: ashanti, condition: "NEW", neededBy: "ASAP" };
    const r = await createRequest(buyerId, input, NOW);
    expect(await prisma.request.findUnique({ where: { id: r.id } })).not.toBeNull();
    expect(spy).toHaveBeenCalledWith(expect.stringContaining(r.id), expect.objectContaining({ message: "db down" }));
    failing.mockRestore(); spy.mockRestore();
  });
});

describe("listMatchingOpenRequests", () => {
  it("returns only matching open, non-expired, non-own requests, newest first, paged by 20", async () => {
    const seller = await mkUser(2, ["SELLER"]);
    await cover(seller, ashanti);
    const expired = await mkReq({ title: "Expired", expiresAt: new Date(NOW.getTime() - 1000) });
    await mkReq({ title: "Accra", regionId: accra });
    await mkReq({ title: "Closed", status: "CLOSED" });
    await prisma.sellerCoverage.create({ data: { userId: buyerId, categoryId, regionId: ashanti } });
    for (let i = 0; i < 22; i++) await mkReq({ title: `R${i}`, createdAt: new Date(NOW.getTime() - i * 1000) });
    const p1 = await listMatchingOpenRequests(seller, { page: 1 }, NOW);
    const p2 = await listMatchingOpenRequests(seller, { page: 2 }, NOW);
    expect(p1).toHaveLength(20);
    expect(p2.map((r) => r.title)).toEqual(["R20", "R21"]);
    expect(p1[0].title).toBe("R0");
    expect([...p1, ...p2].some((r) => r.id === expired.id || r.title === "Accra" || r.title === "Closed")).toBe(false);
    expect(p1[0]).not.toHaveProperty("buyerId");
    expect(await listMatchingOpenRequests(buyerId, { page: 1 }, NOW)).toEqual([]);
  });

  it("applies wholesale rules and matches getPublicRequest's view", async () => {
    const importer = await mkUser(2, ["IMPORTER"]);
    await cover(importer, accra);
    const w = await mkReq({ kind: "WHOLESALE", regionId: northern });
    const feed = await listMatchingOpenRequests(importer, { page: 1 }, NOW);
    expect(feed).toEqual([await getPublicRequest(w.id, NOW)]);
  });
});

describe("notifications service", () => {
  it("lists newest first and marks only the caller's own as read", async () => {
    const a = await mkUser(2, ["SELLER"]); const b = await mkUser(3, ["SELLER"]);
    await prisma.notification.createMany({ data: [
      { userId: a, type: "NEW_REQUEST", payload: {}, createdAt: new Date(NOW.getTime() - 1000) },
      { userId: a, type: "NEW_REQUEST", payload: {}, createdAt: NOW },
      { userId: b, type: "NEW_REQUEST", payload: {} },
    ] });
    const mine = await listNotifications(a);
    expect(mine).toHaveLength(2);
    expect(mine[0].createdAt.getTime()).toBeGreaterThan(mine[1].createdAt.getTime());
    const theirs = await listNotifications(b);
    expect(await markNotificationsRead(a, [mine[0].id, theirs[0].id], NOW)).toBe(1);
    expect((await listNotifications(b))[0].readAt).toBeNull();
    expect((await listNotifications(a)).find((n) => n.id === mine[0].id)?.readAt).toEqual(NOW);
  });
});
