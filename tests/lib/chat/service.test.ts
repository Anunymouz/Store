import { beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { prisma } from "@/lib/db";
import {
  getConversationView, listConversations, markConversationRead, openConversation,
  revealMyContact, sendMessage,
} from "@/lib/chat/service";
import { resetDb } from "../../helpers/db";

const NOW = new Date("2026-11-22T10:00:00Z");
const MIN = 60_000;
let buyerId: string, sellerId: string, otherId: string, requestId: string, offerSellerId: string, listingId: string;

async function err(p: Promise<unknown>) {
  try { await p; } catch (e) { return e instanceof ZodError ? "zod" : (e as Error).message; }
  return "ok";
}

beforeEach(async () => {
  await resetDb();
  buyerId = (await prisma.user.create({ data: { phone: "+233244000001", name: "Kwame", roles: ["BUYER"] } })).id;
  sellerId = (await prisma.user.create({ data: { phone: "+233244000002", name: "Ama", roles: ["SELLER"] } })).id;
  otherId = (await prisma.user.create({ data: { phone: "+233244000003", roles: ["SELLER"] } })).id;
  offerSellerId = sellerId;
  const categoryId = (await prisma.category.findFirstOrThrow({ where: { slug: "furniture" } })).id;
  const regionId = (await prisma.region.findFirstOrThrow()).id;
  requestId = (await prisma.request.create({
    data: {
      buyerId, title: "Sofa", categoryId, kind: "RETAIL", quantity: 1, regionId, condition: "NEW",
      neededBy: "THIS_WEEK", status: "OPEN", expiresAt: new Date(NOW.getTime() + 30 * 86_400_000), createdAt: NOW,
    },
  })).id;
  await prisma.offer.create({
    data: { requestId, sellerId, pricePesewas: 100000, note: "n", availability: "a" },
  });
  listingId = (await prisma.listing.create({
    data: { sellerId, title: "Table", description: "Solid", categoryId, regionId, pricePesewas: 5000, condition: "NEW", status: "ACTIVE" },
  })).id;
});

describe("openConversation", () => {
  it("is idempotent for a request conversation", async () => {
    const a = await openConversation({ buyerId, sellerId, requestId });
    const b = await openConversation({ buyerId, sellerId, requestId });
    expect(b.id).toBe(a.id);
    expect(await prisma.conversation.count()).toBe(1);
  });

  it("creates one row under concurrent opens", async () => {
    const rs = await Promise.all([1, 2, 3, 4].map(() => openConversation({ buyerId, sellerId, requestId })));
    expect(new Set(rs.map((r) => r.id)).size).toBe(1);
    expect(await prisma.conversation.count()).toBe(1);
  });

  it("rejects bad input and unauthorised parties", async () => {
    expect(await err(openConversation({ buyerId, sellerId }))).toBe("invalid");
    expect(await err(openConversation({ buyerId, sellerId, requestId, listingId }))).toBe("invalid");
    expect(await err(openConversation({ buyerId: sellerId, sellerId, requestId }))).toBe("forbidden");
    expect(await err(openConversation({ buyerId: otherId, sellerId, requestId }))).toBe("forbidden");
    expect(await err(openConversation({ buyerId, sellerId: otherId, requestId }))).toBe("forbidden");
    expect(await err(openConversation({ buyerId, sellerId, requestId: "nope" }))).toBe("not_found");
    expect(await err(openConversation({ buyerId, sellerId, listingId: "nope" }))).toBe("not_found");
  });

  it("opens listing conversations only with the listing owner and ACTIVE listing", async () => {
    expect(await err(openConversation({ buyerId, sellerId: otherId, listingId }))).toBe("forbidden");
    const c = await openConversation({ buyerId, sellerId: offerSellerId, listingId });
    expect(c.listingId).toBe(listingId);
    expect((await openConversation({ buyerId, sellerId, listingId })).id).toBe(c.id);
    await prisma.listing.update({ where: { id: listingId }, data: { status: "SOLD" } });
    expect((await openConversation({ buyerId, sellerId, listingId })).id).toBe(c.id);
    expect(await err(openConversation({ buyerId: otherId, sellerId, listingId }))).toBe("invalid_state");
  });
});

describe("sendMessage", () => {
  it("rejects non-participants and bad bodies", async () => {
    const c = await openConversation({ buyerId, sellerId, requestId });
    expect(await err(sendMessage(c.id, otherId, "hi", NOW))).toBe("forbidden");
    expect(await err(sendMessage(c.id, buyerId, "   ", NOW))).toBe("zod");
    expect(await err(sendMessage(c.id, buyerId, "x".repeat(2001), NOW))).toBe("zod");
    expect(await err(sendMessage("nope", buyerId, "hi", NOW))).toBe("not_found");
  });

  it("stores trimmed body at now and notifies the other party", async () => {
    const c = await openConversation({ buyerId, sellerId, requestId });
    const m = await sendMessage(c.id, buyerId, `  ${"y".repeat(100)}  `, NOW);
    expect(m.body).toBe("y".repeat(100));
    expect(m.createdAt).toEqual(NOW);
    const n = await prisma.notification.findMany({ where: { type: "NEW_MESSAGE" } });
    expect(n).toHaveLength(1);
    expect(n[0].userId).toBe(sellerId);
    expect(n[0].payload).toEqual({ conversationId: c.id, preview: "y".repeat(80) });
  });
});

describe("contact reveal and view", () => {
  it("shows the other phone only after they reveal", async () => {
    const c = await openConversation({ buyerId, sellerId, requestId });
    expect((await getConversationView(c.id, sellerId)).other).toEqual({ name: "Kwame", phone: null });
    await revealMyContact(c.id, sellerId, NOW);
    expect((await getConversationView(c.id, sellerId)).other.phone).toBeNull();
    expect((await getConversationView(c.id, buyerId)).other).toEqual({ name: "Ama", phone: "+233244000002" });
    await revealMyContact(c.id, buyerId, NOW);
    expect((await getConversationView(c.id, sellerId)).other.phone).toBe("+233244000001");
    expect(await err(revealMyContact(c.id, otherId, NOW))).toBe("forbidden");
  });

  it("builds subject, ordered messages, mine flag and name fallback", async () => {
    await prisma.user.update({ where: { id: buyerId }, data: { name: null } });
    const c = await openConversation({ buyerId, sellerId, requestId });
    await sendMessage(c.id, sellerId, "second", new Date(NOW.getTime() + MIN));
    await sendMessage(c.id, buyerId, "first", NOW);
    const v = await getConversationView(c.id, sellerId);
    expect(v.other.name).toBe("Buyer");
    expect(v.subject).toEqual({ type: "request", id: requestId, title: "Sofa" });
    expect(v.messages.map((m) => [m.body, m.mine])).toEqual([["first", false], ["second", true]]);
    expect(await err(getConversationView(c.id, otherId))).toBe("forbidden");
    const lc = await openConversation({ buyerId, sellerId, listingId });
    expect((await getConversationView(lc.id, buyerId)).subject.type).toBe("listing");
  });
});

describe("listConversations / markConversationRead", () => {
  it("orders by activity and computes unread", async () => {
    const c1 = await openConversation({ buyerId, sellerId, requestId });
    const c2 = await openConversation({ buyerId, sellerId, listingId });
    await sendMessage(c1.id, buyerId, "older", NOW);
    await sendMessage(c2.id, buyerId, "newer", new Date(NOW.getTime() + MIN));
    let list = await listConversations(sellerId);
    expect(list.map((c) => c.id)).toEqual([c2.id, c1.id]);
    expect(list[0].lastMessage).toEqual({ body: "newer", createdAt: new Date(NOW.getTime() + MIN) });
    expect(list.map((c) => c.unread)).toEqual([true, true]);
    expect((await listConversations(buyerId)).map((c) => c.unread)).toEqual([false, false]);
    await markConversationRead(c2.id, sellerId, NOW);
    list = await listConversations(sellerId);
    expect(list.map((c) => c.unread)).toEqual([false, true]);
    expect(await prisma.notification.count({ where: { readAt: null } })).toBe(1);
  });

  it("has null lastMessage and uses createdAt for empty conversations", async () => {
    const c = await openConversation({ buyerId, sellerId, requestId });
    const [item] = await listConversations(buyerId);
    expect(item.id).toBe(c.id);
    expect(item.lastMessage).toBeNull();
    expect(item.unread).toBe(false);
  });
});
