import { z } from "zod";
import { Prisma, type Conversation, type Message } from "@prisma/client";
import { prisma } from "@/lib/db";
import { normalizeGhanaPhone } from "@/lib/phone";

const bodySchema = z.string().trim().min(1).max(2000);

export type ConversationView = {
  id: string;
  other: { name: string; phone: string | null };
  subject: { type: "request" | "listing"; id: string; title: string };
  messages: { id: string; mine: boolean; body: string; createdAt: Date }[];
};

export type ConversationListItem = {
  id: string;
  other: { name: string };
  subject: { type: "request" | "listing"; id: string; title: string };
  lastMessage: { body: string; createdAt: Date } | null;
  unread: boolean;
  activityAt: Date;
};

export async function openConversation(input: {
  buyerId: string; sellerId: string; requestId?: string; listingId?: string;
}): Promise<Conversation> {
  const { buyerId, sellerId } = input;
  const requestId = input.requestId ?? null;
  const listingId = input.listingId ?? null;
  if ((requestId === null) === (listingId === null)) throw new Error("invalid");
  if (buyerId === sellerId) throw new Error("forbidden");

  let listingActive = true;
  if (requestId) {
    const req = await prisma.request.findUnique({ where: { id: requestId }, select: { buyerId: true } });
    if (!req) throw new Error("not_found");
    if (req.buyerId !== buyerId) throw new Error("forbidden");
    const offer = await prisma.offer.findUnique({
      where: { requestId_sellerId: { requestId, sellerId } }, select: { id: true },
    });
    if (!offer) throw new Error("forbidden");
  } else {
    const l = await prisma.listing.findUnique({ where: { id: listingId! }, select: { sellerId: true, status: true } });
    if (!l) throw new Error("not_found");
    if (l.sellerId !== sellerId) throw new Error("forbidden");
    listingActive = l.status === "ACTIVE";
  }

  // Composite unique treats NULLs as distinct, so look up explicitly.
  const find = () => prisma.conversation.findFirst({ where: { buyerId, sellerId, requestId, listingId } });
  const existing = await find();
  if (existing) return existing;
  if (!listingActive) throw new Error("invalid_state");
  try {
    return await prisma.conversation.create({ data: { buyerId, sellerId, requestId, listingId } });
  } catch (e) {
    // Partial unique indexes make concurrent creates collide; return the winner.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const again = await find();
      if (again) return again;
    }
    throw e;
  }
}

async function loadParticipant(conversationId: string, userId: string) {
  const c = await prisma.conversation.findUnique({ where: { id: conversationId } });
  if (!c) throw new Error("not_found");
  if (c.buyerId !== userId && c.sellerId !== userId) throw new Error("forbidden");
  return c;
}

export async function sendMessage(
  conversationId: string, senderId: string, body: string, now: Date = new Date(),
): Promise<Message> {
  const c = await loadParticipant(conversationId, senderId);
  const text = bodySchema.parse(body);
  const recipientId = c.buyerId === senderId ? c.sellerId : c.buyerId;
  const [message] = await prisma.$transaction([
    prisma.message.create({ data: { conversationId, senderId, body: text, createdAt: now } }),
    prisma.notification.create({
      data: {
        userId: recipientId, type: "NEW_MESSAGE",
        payload: { conversationId, preview: text.slice(0, 80) }, createdAt: now,
      },
    }),
  ]);
  return message;
}

export async function revealMyContact(
  conversationId: string, userId: string, now: Date = new Date(),
): Promise<void> {
  const c = await loadParticipant(conversationId, userId);
  await prisma.conversation.update({
    where: { id: conversationId },
    data: c.buyerId === userId ? { buyerContactSharedAt: now } : { sellerContactSharedAt: now },
  });
}

export type ShareMyPhoneResult =
  | { ok: true }
  | { ok: false; code: "need_phone" | "invalid_phone" | "phone_taken" | "forbidden" };

/**
 * Shares the user's phone in a conversation. If they have no saved phone, `rawPhone` is validated
 * (Ghana mobile), saved as +233…, then the contact is revealed. Nothing is saved or shared on failure.
 */
export async function shareMyPhone(
  conversationId: string, userId: string, rawPhone?: string, now: Date = new Date(),
): Promise<ShareMyPhoneResult> {
  try {
    await loadParticipant(conversationId, userId);
  } catch (e) {
    if (e instanceof Error && (e.message === "forbidden" || e.message === "not_found")) return { ok: false, code: "forbidden" };
    throw e;
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { phone: true } });
  const raw = rawPhone?.trim() ?? "";
  if (!user.phone) {
    if (!raw) return { ok: false, code: "need_phone" };
    const phone = normalizeGhanaPhone(raw);
    if (!phone) return { ok: false, code: "invalid_phone" };
    try {
      await prisma.user.update({ where: { id: userId }, data: { phone } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { ok: false, code: "phone_taken" };
      throw e;
    }
  }
  await revealMyContact(conversationId, userId, now);
  return { ok: true };
}

async function subjectOf(c: { requestId: string | null; listingId: string | null }) {
  if (c.requestId) {
    const r = await prisma.request.findUnique({ where: { id: c.requestId }, select: { title: true } });
    return { type: "request" as const, id: c.requestId, title: r?.title ?? "" };
  }
  const l = await prisma.listing.findUnique({ where: { id: c.listingId! }, select: { title: true } });
  return { type: "listing" as const, id: c.listingId!, title: l?.title ?? "" };
}

export async function getConversationView(conversationId: string, viewerId: string): Promise<ConversationView> {
  const c = await loadParticipant(conversationId, viewerId);
  const viewerIsBuyer = c.buyerId === viewerId;
  const [other, subject, messages] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: viewerIsBuyer ? c.sellerId : c.buyerId }, select: { name: true, phone: true },
    }),
    subjectOf(c),
    prisma.message.findMany({ where: { conversationId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] }),
  ]);
  const revealed = viewerIsBuyer ? c.sellerContactSharedAt : c.buyerContactSharedAt;
  return {
    id: c.id,
    other: { name: other.name ?? (viewerIsBuyer ? "Seller" : "Buyer"), phone: revealed ? other.phone : null },
    subject,
    messages: messages.map((m) => ({ id: m.id, mine: m.senderId === viewerId, body: m.body, createdAt: m.createdAt })),
  };
}

const convoFilter = (conversationId: string): Prisma.NotificationWhereInput => ({
  type: "NEW_MESSAGE",
  payload: { path: ["conversationId"], equals: conversationId },
});

/**
 * Unread rule: the last message was sent by the other party AND the user still
 * has at least one unread NEW_MESSAGE notification for this conversation.
 */
export async function listConversations(userId: string): Promise<ConversationListItem[]> {
  const convos = await prisma.conversation.findMany({
    where: { OR: [{ buyerId: userId }, { sellerId: userId }] },
    include: {
      buyer: { select: { name: true } },
      seller: { select: { name: true } },
      messages: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 1 },
    },
  });
  const items = await Promise.all(convos.map(async (c) => {
    const last = c.messages[0] ?? null;
    const isBuyer = c.buyerId === userId;
    let unread = false;
    if (last && last.senderId !== userId) {
      unread = (await prisma.notification.count({
        where: { userId, readAt: null, ...convoFilter(c.id) },
      })) > 0;
    }
    return {
      id: c.id,
      other: { name: (isBuyer ? c.seller.name : c.buyer.name) ?? (isBuyer ? "Seller" : "Buyer") },
      subject: await subjectOf(c),
      lastMessage: last ? { body: last.body, createdAt: last.createdAt } : null,
      unread,
      activityAt: last?.createdAt ?? c.createdAt,
    };
  }));
  return items.sort((a, b) => b.activityAt.getTime() - a.activityAt.getTime());
}

export async function markConversationRead(
  conversationId: string, userId: string, now: Date = new Date(),
): Promise<number> {
  const { count } = await prisma.notification.updateMany({
    where: { userId, readAt: null, ...convoFilter(conversationId) },
    data: { readAt: now },
  });
  return count;
}
