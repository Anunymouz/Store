import { test, expect, type Browser, type Page } from "@playwright/test";
import { db, newPhone, seedFurnitureRequest, tag } from "./fixtures";

test.afterAll(() => db.$disconnect());

const PNG = {
  name: "sofa.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  ),
};

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

async function loginAsSeller(page: Page, phone = newPhone()) {
  await page.goto("/login");
  await page.getByLabel("Phone number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Your name").fill("Esi Seller");
  await page.getByLabel("Sell", { exact: true }).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Furniture", { exact: true }).check();
  await page.getByLabel("Ashanti", { exact: true }).check();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page).toHaveURL(/\/seller\/feed$/);
}

async function sendOffer(page: Page, requestId: string, price: string) {
  await page.goto(`/requests/${requestId}`);
  await page.getByLabel("Your price (GH₵)").fill(price);
  await page.getByLabel("Note to the buyer").fill("Brand new, can deliver in Kumasi.");
  await page.getByLabel("Availability").fill("This week");
  await page.getByRole("button", { name: "Send offer" }).click();
}

test.describe("seller", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("feed, offers with the daily cap, then a listing a visitor can find", async ({ page, browser }) => {
    const sofaTitle = `Grey sofa ${tag()}`;
    const extraIds: string[] = [];
    for (let i = 1; i <= 5; i++) extraIds.push(await seedFurnitureRequest(`Cap test ${i} ${tag()}`));
    const sofaId = await seedFurnitureRequest(sofaTitle);

    await loginAsSeller(page);
    await expect(page.getByText("Offers left today: 5")).toBeVisible();
    await page.getByRole("link", { name: new RegExp(sofaTitle) }).click();
    await expect(page).toHaveURL(new RegExp(`/requests/${sofaId}$`));

    await page.getByLabel("Your price (GH₵)").fill("2800");
    await page.getByLabel("Note to the buyer").fill("Grey 3-seater, barely used.");
    await page.getByLabel("Availability").fill("Today");
    await page.getByLabel("Photos").setInputFiles(PNG);
    await page.getByRole("button", { name: "Send offer" }).click();
    await expect(page.getByText("Your offer: GH₵2,800")).toBeVisible();

    // Edit the offer.
    await page.getByLabel("Your price (GH₵)").fill("2700");
    await page.getByRole("button", { name: "Update offer" }).click();
    await expect(page.getByText("Your offer: GH₵2,700")).toBeVisible();

    await page.goto("/seller/feed");
    await expect(page.getByText("Offers left today: 4")).toBeVisible();

    // Four more offers use up the free five; the next one is refused in plain words.
    for (let i = 0; i < 4; i++) {
      await sendOffer(page, extraIds[i], "1500");
      await expect(page.getByText("Your offer: GH₵1,500")).toBeVisible();
    }
    await sendOffer(page, extraIds[4], "1500");
    await expect(page.locator("main").getByRole("alert")).toHaveText("You've used your 5 free offers today. They reset at midnight.");

    // Create a listing.
    await page.goto("/listings/new");
    await page.getByLabel("Title").fill("Grey 3-seater sofa");
    await page.getByLabel("Category").selectOption({ label: "Furniture" });
    await page.getByLabel("Price (GH₵)").fill("2500");
    await page.getByLabel("Condition").selectOption("USED");
    await page.getByLabel("Region").selectOption({ label: "Ashanti" });
    await page.getByLabel("Town").selectOption({ label: "Kumasi" });
    await page.getByLabel("Photos").setInputFiles(PNG);
    await page.getByRole("button", { name: "Post listing" }).click();
    await expect(page).toHaveURL(/\/seller\/listings$/);
    await expect(page.getByText("Grey 3-seater sofa")).toBeVisible();

    // A visitor finds it by searching "sofa" and can open it.
    const visitor = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    await visitor.goto("/");
    await visitor.getByRole("search").first().getByLabel("Search listings").fill("sofa");
    await visitor.getByRole("search").first().getByRole("button", { name: "Search" }).click();
    await expect(visitor).toHaveURL(/q=sofa/);
    await visitor.getByRole("link", { name: /Grey 3-seater sofa/ }).first().click();
    await expect(visitor.getByRole("heading", { name: "Grey 3-seater sofa" })).toBeVisible();
    await expect(visitor.getByRole("button", { name: "Chat with seller" })).toBeVisible();
    await visitor.context().close();
  });

  test("non-sellers are redirected away from seller pages", async ({ page, browser }) => {
    await page.goto("/seller/feed");
    await expect(page).toHaveURL(/\/login/);
    const buyer = await (await browser.newContext()).newPage();
    await buyer.goto("/login");
    await buyer.getByLabel("Phone number").fill(newPhone());
    await buyer.getByRole("button", { name: "Send code" }).click();
    await buyer.getByLabel("6-digit code").fill("000000");
    await buyer.getByRole("button", { name: "Verify" }).click();
    await expect(buyer).toHaveURL(/\/onboarding$/);
    await buyer.goto("/seller/feed");
    await expect(buyer).toHaveURL(/\/onboarding$/); // no primary role yet
    await buyer.getByLabel("Your name").fill("Kojo Buyer");
    await buyer.getByLabel("Buy", { exact: true }).check();
    await buyer.getByRole("button", { name: "Continue" }).click();
    await buyer.goto("/seller/coverage");
    await expect(buyer).toHaveURL(/\/seller\/start\?next=%2Fseller%2Fcoverage$/); // buyers are invited to start selling
    await buyer.context().close();
  });

  test("coverage page is pre-filled and saves changes", async ({ page }) => {
    await loginAsSeller(page);
    await page.goto("/seller/coverage");
    await expect(page.getByLabel("Furniture", { exact: true })).toBeChecked();
    await expect(page.getByLabel("Ashanti", { exact: true })).toBeChecked();
    await expect(page.getByLabel("Eastern", { exact: true })).not.toBeChecked();
    await page.getByLabel("Eastern", { exact: true }).check();
    await page.getByRole("button", { name: "Save coverage" }).click();
    await expect(page).toHaveURL(/\/seller\/feed$/);
    await page.goto("/seller/coverage");
    await expect(page.getByLabel("Eastern", { exact: true })).toBeChecked();
  });

  test("filters open in a bottom sheet on mobile", async ({ page }) => {
    await page.goto("/listings");
    await page.getByRole("button", { name: "Filters" }).click();
    const sheet = page.getByRole("dialog", { name: "Filters" });
    await expect(sheet).toBeVisible();
    await sheet.getByLabel("Condition").selectOption("USED");
    await sheet.getByRole("button", { name: "Show results" }).click();
    await expect(page).toHaveURL(/\/listings\?.*condition=USED/);
  });
});

async function viewAsSeller(browser: Browser, width: number) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  const page = await ctx.newPage();
  await loginAsSeller(page);
  return { ctx, page };
}

for (const width of [360, 768, 1440]) {
  test(`no horizontal scroll at ${width}px on /listings`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/listings");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });

  test(`no horizontal scroll at ${width}px on /seller/feed`, async ({ browser }) => {
    await seedFurnitureRequest(`Wide title ${"x".repeat(60)} ${tag()}`);
    const { ctx, page } = await viewAsSeller(browser, width);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await ctx.close();
  });
}

test("hostile query params render a normal page", async ({ page }) => {
  const requestId = await seedFurnitureRequest(`Param test ${tag()}`);
  const listing = await db.listing.findFirstOrThrow({ where: { status: "ACTIVE" }, select: { id: true } }).catch(async () => {
    const [seller, category, region] = await Promise.all([
      db.user.create({ data: { phone: `+233${newPhone().slice(1)}`, name: "Param Seller", roles: ["SELLER"], primaryRole: "SELLER" } }),
      db.category.findFirstOrThrow({ where: { slug: "furniture" } }),
      db.region.findFirstOrThrow({ where: { name: "Ashanti" } }),
    ]);
    return db.listing.create({ data: { sellerId: seller.id, title: "Param chair", description: "", categoryId: category.id, pricePesewas: 1000, condition: "NEW", regionId: region.id }, select: { id: true } });
  });
  for (const url of ["/listings?max=99999999999", "/?min=9999999999k", "/listings?min=500&max=100"]) {
    expect((await page.goto(url))?.status(), url).toBe(200);
  }
  for (const url of [`/listings/${listing.id}?error=constructor`, `/requests/${requestId}?error=constructor`]) {
    const res = await page.goto(url);
    expect(res?.status(), url).toBe(200);
    await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
    await expect(page.locator("main")).not.toContainText("function");
  }
});
