import type { Prisma, Request } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  publicRequestSelect, toPublicRequestView, type PublicRequestView,
} from "@/lib/requests/service";

const PAGE_SIZE = 20;

/** User ids (unique, buyer excluded) who should be alerted to this request. */
export async function findRecipients(
  request: Pick<Request, "buyerId" | "categoryId" | "regionId" | "kind">,
): Promise<string[]> {
  const regionMatch: Prisma.SellerCoverageWhereInput = {
    OR: [{ regionId: request.regionId }, { regionId: null }],
  };
  const audience: Prisma.SellerCoverageWhereInput =
    request.kind === "RETAIL"
      ? { user: { roles: { hasSome: ["SELLER", "IMPORTER"] } }, ...regionMatch }
      : { OR: [{ user: { roles: { has: "IMPORTER" } } }, { bulk: true, ...regionMatch }] };
  const rows = await prisma.sellerCoverage.findMany({
    where: { categoryId: request.categoryId, userId: { not: request.buyerId }, ...audience },
    select: { userId: true },
    distinct: ["userId"],
  });
  return rows.map((r) => r.userId);
}

export async function notifyMatches(requestId: string): Promise<number> {
  const request = await prisma.request.findUnique({
    where: { id: requestId },
    include: { region: { select: { name: true } } },
  });
  if (!request) throw new Error("not_found");
  const recipients = await findRecipients(request);
  if (recipients.length === 0) return 0;
  const payload = {
    requestId: request.id,
    title: request.title,
    regionName: request.region.name,
    kind: request.kind,
  };
  const { count } = await prisma.notification.createMany({
    data: recipients.map((userId) => ({ userId, type: "NEW_REQUEST", payload })),
  });
  return count;
}

/** Seller feed: open, non-expired requests this user would be a recipient for. */
export async function listMatchingOpenRequests(
  userId: string,
  opts: { page: number },
  now: Date = new Date(),
): Promise<PublicRequestView[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { roles: true, coverage: true },
  });
  if (!user) return [];
  const canRetail = user.roles.includes("SELLER") || user.roles.includes("IMPORTER");
  const isImporter = user.roles.includes("IMPORTER");
  const clauses: Prisma.RequestWhereInput[] = [];
  for (const c of user.coverage) {
    const region = c.regionId ? { regionId: c.regionId } : {};
    if (canRetail) clauses.push({ kind: "RETAIL", categoryId: c.categoryId, ...region });
    if (isImporter) clauses.push({ kind: "WHOLESALE", categoryId: c.categoryId });
    if (c.bulk) clauses.push({ kind: "WHOLESALE", categoryId: c.categoryId, ...region });
  }
  if (clauses.length === 0) return [];
  const page = Math.max(1, Math.floor(opts.page) || 1);
  const rows = await prisma.request.findMany({
    where: { status: "OPEN", expiresAt: { gt: now }, buyerId: { not: userId }, OR: clauses },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: publicRequestSelect,
  });
  return rows.map((r) => toPublicRequestView(r, now));
}
