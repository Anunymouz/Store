import { beforeEach, describe, expect, it } from "vitest";
import { addMyPhone } from "@/lib/auth/account";
import { shareMyPhone } from "@/lib/chat/service";
import { prisma } from "@/lib/db";
import { resetDb } from "../helpers/db";

async function setup(buyerPhone: string | null = null) {
  const buyer = await prisma.user.create({
    data: { email: "buyer@example.com", name: "Kofi", phone: buyerPhone, roles: ["BUYER"], primaryRole: "BUYER" },
  });
  const seller = await prisma.user.create({
    data: { email: "seller@example.com", name: "Esi", roles: ["BUYER", "SELLER"], primaryRole: "SELLER" },
  });
  return { buyer, seller };
}

async function convo(buyerId: string, sellerId: string) {
  const cat = await prisma.category.findFirstOrThrow();
  const region = await prisma.region.findFirstOrThrow();
  const req = await prisma.request.create({
    data: {
      buyerId, title: "Sofa", categoryId: cat.id, kind: "RETAIL", quantity: 1, regionId: region.id,
      condition: "NEW", neededBy: "THIS_WEEK", expiresAt: new Date(Date.now() + 30 * 86_400_000),
    },
  });
  return prisma.conversation.create({ data: { buyerId, sellerId, requestId: req.id } });
}

describe("shareMyPhone", () => {
  beforeEach(resetDb);

  it("without a saved phone and no input: need_phone, nothing shared", async () => {
    const { buyer, seller } = await setup();
    const c = await convo(buyer.id, seller.id);
    expect(await shareMyPhone(c.id, buyer.id)).toEqual({ ok: false, code: "need_phone" });
    expect(await shareMyPhone(c.id, buyer.id, "  ")).toEqual({ ok: false, code: "need_phone" });
    expect((await prisma.conversation.findUniqueOrThrow({ where: { id: c.id } })).buyerContactSharedAt).toBeNull();
  });

  it("rejects an invalid number without saving or sharing", async () => {
    const { buyer, seller } = await setup();
    const c = await convo(buyer.id, seller.id);
    expect(await shareMyPhone(c.id, buyer.id, "12345")).toEqual({ ok: false, code: "invalid_phone" });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: buyer.id } })).phone).toBeNull();
    expect((await prisma.conversation.findUniqueOrThrow({ where: { id: c.id } })).buyerContactSharedAt).toBeNull();
  });

  it("saves a valid number as +233 and then shares (buyer side)", async () => {
    const { buyer, seller } = await setup();
    const c = await convo(buyer.id, seller.id);
    expect(await shareMyPhone(c.id, buyer.id, "024 123 4567")).toEqual({ ok: true });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: buyer.id } })).phone).toBe("+233241234567");
    const after = await prisma.conversation.findUniqueOrThrow({ where: { id: c.id } });
    expect(after.buyerContactSharedAt).not.toBeNull();
    expect(after.sellerContactSharedAt).toBeNull();
  });

  it("sets sellerContactSharedAt for the seller", async () => {
    const { buyer, seller } = await setup();
    const c = await convo(buyer.id, seller.id);
    expect(await shareMyPhone(c.id, seller.id, "0551234567")).toEqual({ ok: true });
    expect((await prisma.conversation.findUniqueOrThrow({ where: { id: c.id } })).sellerContactSharedAt).not.toBeNull();
  });

  it("uses the saved phone when none is given", async () => {
    const { buyer, seller } = await setup("+233241234567");
    const c = await convo(buyer.id, seller.id);
    expect(await shareMyPhone(c.id, buyer.id)).toEqual({ ok: true });
    expect((await prisma.conversation.findUniqueOrThrow({ where: { id: c.id } })).buyerContactSharedAt).not.toBeNull();
  });

  it("another user's phone is phone_taken and nothing is shared", async () => {
    const { buyer, seller } = await setup();
    await prisma.user.create({ data: { email: "x@example.com", phone: "+233241234567" } });
    const c = await convo(buyer.id, seller.id);
    expect(await shareMyPhone(c.id, buyer.id, "0241234567")).toEqual({ ok: false, code: "phone_taken" });
    expect((await prisma.conversation.findUniqueOrThrow({ where: { id: c.id } })).buyerContactSharedAt).toBeNull();
  });

  it("a non-participant is forbidden and saves nothing", async () => {
    const { buyer, seller } = await setup();
    const c = await convo(buyer.id, seller.id);
    const stranger = await prisma.user.create({ data: { email: "s@example.com" } });
    expect(await shareMyPhone(c.id, stranger.id, "0241234567")).toEqual({ ok: false, code: "forbidden" });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: stranger.id } })).phone).toBeNull();
    expect(await shareMyPhone("nope", stranger.id, "0241234567")).toEqual({ ok: false, code: "forbidden" });
  });
});

describe("addMyPhone", () => {
  beforeEach(resetDb);

  it("rejects an invalid number", async () => {
    const u = await prisma.user.create({ data: { email: "a@example.com" } });
    expect(await addMyPhone(u.id, "12345")).toBe("invalid_phone");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: u.id } })).phone).toBeNull();
  });
  it("reports phone_taken when another user has it", async () => {
    await prisma.user.create({ data: { email: "x@example.com", phone: "+233241234567" } });
    const u = await prisma.user.create({ data: { email: "a@example.com" } });
    expect(await addMyPhone(u.id, "024 123 4567")).toBe("phone_taken");
  });
  it("stores a valid number as +233", async () => {
    const u = await prisma.user.create({ data: { email: "a@example.com" } });
    expect(await addMyPhone(u.id, "0551234567")).toBe("ok");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: u.id } })).phone).toBe("+233551234567");
  });
});
