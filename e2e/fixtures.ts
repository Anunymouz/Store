import { PrismaClient } from "@prisma/client";

/** Direct DB access to the e2e database (Ruling R5). */
export const db = new PrismaClient({ datasourceUrl: process.env.E2E_DATABASE_URL });

export const newPhone = () => `024${Math.floor(1_000_000 + Math.random() * 9_000_000)}`;
export const tag = () => Math.random().toString(36).slice(2, 8);

/** Creates a buyer and one open RETAIL request in Furniture / Ashanti; returns the request id. */
export async function seedFurnitureRequest(title: string, buyerPhone = newPhone()): Promise<string> {
  const category = await db.category.findFirstOrThrow({ where: { slug: "furniture" } });
  const region = await db.region.findFirstOrThrow({ where: { name: "Ashanti" } });
  const buyer = await db.user.create({
    data: { phone: `+233${buyerPhone.slice(1)}`, name: "Ama Buyer", roles: ["BUYER"], primaryRole: "BUYER" },
  });
  const request = await db.request.create({
    data: {
      buyerId: buyer.id,
      title,
      categoryId: category.id,
      kind: "RETAIL",
      quantity: 1,
      budgetMaxPesewas: 300_000,
      regionId: region.id,
      condition: "ANY",
      neededBy: "FLEXIBLE",
      expiresAt: new Date(Date.now() + 30 * 86_400_000),
    },
  });
  return request.id;
}
