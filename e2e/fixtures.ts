import { expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/** Direct DB access to the e2e database (Ruling R5). */
const e2eUrl = process.env.E2E_DATABASE_URL;
if (!e2eUrl) {
  // Never fall back to DATABASE_URL: fixtures write rows directly and must not touch the dev database.
  throw new Error("E2E_DATABASE_URL is not set; refusing to run e2e fixtures against any other database.");
}
export const db = new PrismaClient({ datasourceUrl: e2eUrl });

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

async function verifyPhone(page: Page, phone: string) {
  await page.goto("/login");
  await page.getByLabel("Phone number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
}

/** Signs up a new buyer through the UI and lands on the home page. */
export async function signUpBuyer(page: Page, phone: string, name = "Ama Buyer") {
  await verifyPhone(page, phone);
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Buy", { exact: true }).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/$/);
}

/** Signs up a new seller of Furniture in Ashanti through the UI and lands on the seller feed. */
export async function signUpSeller(page: Page, phone: string, name = "Esi Seller") {
  await verifyPhone(page, phone);
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Sell", { exact: true }).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Furniture", { exact: true }).check();
  await page.getByLabel("Ashanti", { exact: true }).check();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page).toHaveURL(/\/seller\/feed$/);
}
