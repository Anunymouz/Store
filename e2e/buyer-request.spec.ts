import { test, expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient({ datasourceUrl: process.env.E2E_DATABASE_URL });
test.afterAll(() => db.$disconnect());

const newPhone = () => `024${Math.floor(1_000_000 + Math.random() * 9_000_000)}`;

async function loginBuyer(page: Page, phone: string, name: string, next: string) {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Phone number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Buy", { exact: true }).check();
  await page.getByRole("button", { name: "Continue" }).click();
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
}

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("home shows listings and the Request button opens the form", async ({ page }) => {
    await seedListings();
    await page.goto("/");
    await expect(page.getByText("Oak dining table")).toBeVisible();
    await expect(page.getByRole("heading", { name: "What buyers need" })).toBeVisible();
    const request = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /Request/ });
    await expect(request).toBeVisible();
    await request.click();
    await expect(page).toHaveURL(/\/login\?next=%2Frequests%2Fnew|\/requests\/new/);
  });

  test("searching for nothing shows the banner pre-filling the title", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("search").first().getByLabel("Search listings").fill("zzzz");
    await page.getByRole("search").first().getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/q=zzzz/);
    const link = page.getByRole("link", { name: "Post a request" }).first();
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "/requests/new?title=zzzz");
    await link.click();
    await page.getByLabel("Phone number").fill(newPhone());
    await page.getByRole("button", { name: "Send code" }).click();
    await page.getByLabel("6-digit code").fill("000000");
    await page.getByRole("button", { name: "Verify" }).click();
    await page.getByLabel("Your name").fill("Zed Buyer");
    await page.getByLabel("Buy", { exact: true }).check();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.goto("/requests/new?title=zzzz");
    await expect(page.getByLabel("What do you need?")).toHaveValue("zzzz");
  });

  test("buyer posts a request; public page shows budget and hides identity", async ({ page, request }) => {
    const phone = newPhone();
    await loginBuyer(page, phone, "Kofi Buyer", "/requests/new");
    await page.goto("/requests/new");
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
    const user = await db.user.findUniqueOrThrow({ where: { phone: `+233${phone.slice(1)}` } });
    const res = await request.get(page.url());
    expect(res.ok()).toBe(true);
    const html = await res.text();
    expect(html).toContain("3 seater sofa");
    expect(html).toContain('property="og:title"');
    for (const needle of [phone, phone.slice(1), `+233${phone.slice(1)}`, user.id]) expect(html).not.toContain(needle);
    expect(html).not.toContain("Mark fulfilled");

    // Close it.
    await page.getByRole("button", { name: "Close" }).click();
    await expect(page.getByText("Closed", { exact: true })).toBeVisible();
  });
});

test.describe("desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("bottom bar hidden; header Post a request opens the form; three columns", async ({ page }) => {
    await seedListings();
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
    await expect(page.getByRole("complementary", { name: "Categories" })).toBeVisible();
    await expect(page.getByRole("complementary", { name: "What buyers need" })).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await page.getByRole("banner").getByRole("link", { name: "Post a request" }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Frequests%2Fnew|\/requests\/new/);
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
