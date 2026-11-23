import { test, expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { signUp } from "./helpers/auth";

const db = new PrismaClient({ datasourceUrl: process.env.E2E_DATABASE_URL });
test.afterAll(() => db.$disconnect());

/** Opens `next` signed out (its guard shows the card there) and creates a buyer account in place. */
async function signUpBuyerAt(page: Page, name: string, next: string) {
  await page.goto(next);
  const account = await signUp(page, { role: "BUYER", name, open: false });
  await expect(page).toHaveURL(new RegExp(`${next.replace(/[?]/g, "\\?")}$`));
  return account;
}

async function seedListings() {
  const seller = await db.user.upsert({
    where: { phone: "+233200000999" },
    update: {},
    create: { phone: "+233200000999", name: "Seed Seller", roles: ["SELLER"], primaryRole: "SELLER" },
  });
  const cat = await db.category.findFirstOrThrow({ where: { slug: "furniture" } });
  const town = await db.town.findFirstOrThrow({ where: { name: "Kumasi" } });
  if ((await db.listing.count({ where: { sellerId: seller.id } })) === 0) {
    for (const title of ["Oak dining table", "Office chair", "Wooden wardrobe"]) {
      await db.listing.create({
        data: { sellerId: seller.id, title, description: "", categoryId: cat.id, pricePesewas: 150000, condition: "NEW", regionId: town.regionId, townId: town.id },
      });
    }
  }
  // Other specs keep adding listings to the shared e2e database: keep these the newest so home shows them.
  await db.listing.updateMany({ where: { sellerId: seller.id }, data: { createdAt: new Date() } });
}

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("home shows listings and the Request button opens the form", async ({ page }) => {
    await seedListings();
    await page.goto("/");
    await expect(page.getByText("Oak dining table")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Fresh near you" })).toBeVisible();
    const request = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /Request/ });
    await expect(request).toBeVisible();
    await request.click();
    await expect(page).toHaveURL(/\/requests\/new\?auth=signin&next=%2Frequests%2Fnew$/);
  });

  test("searching for nothing shows the banner pre-filling the title", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Search Needam" }).click();
    const sheet = page.getByRole("dialog", { name: "Search Needam" });
    await sheet.getByLabel("What").fill("zzzz");
    await sheet.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/q=zzzz/);
    const link = page.getByRole("link", { name: "Post a request" }).first();
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "/requests/new?title=zzzz");
    await link.click();
    // Signed out: the card opens on the form's page; after sign-up the action continues with the title kept.
    await signUp(page, { role: "BUYER", name: "Zed Buyer", open: false });
    await expect(page).toHaveURL(/\/requests\/new\?title=zzzz$/);
    await expect(page.getByLabel("What do you need?")).toHaveValue("zzzz");
  });

  test("buyer posts a request; public page shows budget and hides identity", async ({ page, request }) => {
    const { email } = await signUpBuyerAt(page, "Kofi Buyer", "/requests/new");
    await db.user.update({ where: { email }, data: { phone: `+233${Math.floor(200_000_000 + Math.random() * 99_999_999)}` } });
    await page.getByLabel("What do you need?").fill("3 seater sofa");
    await expect(page.getByLabel("Category")).toHaveValue(/.+/); // auto-suggested
    await expect(page.getByLabel("Category").locator("option:checked")).toHaveText("Furniture");
    await page.getByLabel("Budget (GH₵)").fill("3k");
    await page.getByLabel("Region").selectOption({ label: "Ashanti" });
    await page.getByLabel("Town").selectOption({ label: "Kumasi" });
    await page.getByRole("button", { name: "Post request" }).click();

    await expect(page).toHaveURL(/\/requests\/[^/]+$/);
    await expect(page.getByRole("heading", { name: "3 seater sofa" })).toBeVisible();
    await expect(page.getByText("GH₵3,000").first()).toBeVisible();
    await expect(page.getByText("0 offers").first()).toBeVisible();
    // Owner controls are shown to the buyer.
    await expect(page.getByRole("button", { name: "Mark fulfilled" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Renew" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Close" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Share on WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=3%20seater%20sofa%20/);

    // Anonymous fetch of the public HTML: no phone (any form), no buyer id, no owner controls.
    const user = await db.user.findUniqueOrThrow({ where: { email } });
    const phone = `0${user.phone!.slice(4)}`;
    const res = await request.get(page.url());
    expect(res.ok()).toBe(true);
    const html = await res.text();
    expect(html).toContain("3 seater sofa");
    expect(html).toContain('property="og:title"');
    for (const needle of [phone, phone.slice(1), user.phone!, user.id, email]) expect(html).not.toContain(needle);
    expect(html).not.toContain("Mark fulfilled");

    // Close it.
    await page.getByRole("button", { name: "Close" }).click();
    await expect(page.getByText("Closed", { exact: true })).toBeVisible();
  });
});

test.describe("desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("bottom bar hidden; header Post a request opens the form; visitors get the full-width grid", async ({ page }) => {
    await seedListings();
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
    // Categories live in the icon tabs under the search pill; the old sidebar is gone.
    await expect(page.getByRole("navigation", { name: "Categories" })).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Categories" })).toHaveCount(0);
    // Spec §3.1: the "What buyers need" rail is for signed-in sellers and importers only (e2e/home.spec.ts).
    await expect(page.getByRole("complementary", { name: "What buyers need" })).toHaveCount(0);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await page.getByRole("banner").getByRole("link", { name: "Post a request" }).click();
    await expect(page).toHaveURL(/\/requests\/new\?auth=signin&next=%2Frequests%2Fnew$/);
  });
});

for (const width of [360, 768, 1440]) {
  test(`no horizontal scroll at ${width}px on /`, async ({ page }) => {
    await seedListings();
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.getByText("Oak dining table")).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}
