import { test, expect, type Browser, type Page } from "@playwright/test";
import { db, seedFurnitureRequest, tag } from "./fixtures";
import { signUp, type SignUpRole } from "./helpers/auth";

test.afterAll(() => db.$disconnect());

const BANNER = "Can't find it? Say what you need.";
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

/** One fresh listing and one fresh open request, both the newest so home shows them. */
async function seed() {
  const t = tag();
  const [seller, category, region] = await Promise.all([
    db.user.create({ data: { email: `home.seller.${t}@example.com`, name: "Kwame Seller", roles: ["SELLER"], primaryRole: "SELLER" } }),
    db.category.findFirstOrThrow({ where: { slug: "furniture" } }),
    db.region.findFirstOrThrow({ where: { name: "Ashanti" } }),
  ]);
  const listing = await db.listing.create({
    data: { sellerId: seller.id, title: `Teak side table ${t}`, description: "Solid teak.", categoryId: category.id, pricePesewas: 320_000, condition: "USED", regionId: region.id },
  });
  const requestTitle = `Needed: bunk bed ${t}`;
  const requestId = await seedFurnitureRequest(requestTitle);
  return { listing, requestId, requestTitle };
}

const itemsGrid = (page: Page) => page.getByRole("region", { name: "Items for sale" }).getByRole("list");
const columns = (page: Page) => itemsGrid(page).evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);

async function signedInPage(browser: Browser, role: SignUpRole, width = 1440): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage();
  await signUp(page, { role });
  return page;
}

test.describe("laptop 1440", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("signed out: no boards, a 5-column grid with the banner above it", async ({ page }) => {
    const { listing, requestTitle } = await seed();
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Fresh near you" })).toBeVisible();
    await expect(page.getByRole("link", { name: new RegExp(listing.title) })).toBeVisible();
    await expect(page.getByRole("complementary", { name: "What buyers need" })).toHaveCount(0);
    await expect(page.getByText(requestTitle)).toHaveCount(0);
    expect(await columns(page)).toBe(5);
    const banner = page.getByText(BANNER);
    await expect(banner).toBeVisible();
    expect((await banner.boundingBox())!.y).toBeLessThan((await itemsGrid(page).boundingBox())!.y);
    // No Categories sidebar any more: the icon tabs under the search pill do that job.
    await expect(page.getByRole("complementary", { name: "Categories" })).toHaveCount(0);
  });

  test("a buyer sees the same visitor layout", async ({ browser }) => {
    const { requestTitle } = await seed();
    const page = await signedInPage(browser, "BUYER");
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Fresh near you" })).toBeVisible();
    await expect(page.getByRole("complementary", { name: "What buyers need" })).toHaveCount(0);
    await expect(page.getByText(requestTitle)).toHaveCount(0);
    expect(await columns(page)).toBe(5);
    await expect(page.getByText(BANNER)).toBeVisible();
    await page.context().close();
  });

  for (const role of ["SELLER", "IMPORTER"] as const) {
    test(`a ${role.toLowerCase()} sees the "What buyers need" boards beside a 4-column grid`, async ({ browser }) => {
      const { requestId, requestTitle } = await seed();
      const page = await signedInPage(browser, role);
      await page.goto("/");
      const rail = page.getByRole("complementary", { name: "What buyers need" });
      await expect(rail).toBeVisible();
      await expect(rail.getByRole("link", { name: new RegExp(requestTitle) })).toHaveAttribute("href", `/requests/${requestId}`);
      await expect(rail.getByText(BANNER)).toBeVisible();
      await expect(rail.getByRole("link", { name: "More for you" })).toHaveAttribute("href", "/seller/feed");
      expect(await columns(page)).toBe(4);
      // The rail sits to the right of the grid.
      expect((await rail.boundingBox())!.x).toBeGreaterThan((await itemsGrid(page).boundingBox())!.x + 600);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await page.context().close();
    });
  }

  test("listing prices use the display font", async ({ page }) => {
    const { listing } = await seed();
    await page.goto("/");
    const price = page.getByRole("link", { name: new RegExp(listing.title) }).getByText("GH₵3,200");
    await expect(price).toBeVisible();
    expect(await price.evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Bricolage");
    expect(await price.evaluate((el) => getComputedStyle(el).fontSize)).toBe("24px");
  });
});

test("the raw home HTML carries no request title for a visitor or a buyer", async ({ page, browser }) => {
  const { requestTitle } = await seed();
  // Streamed boundaries end up in the same response body, so a rail rendered then hidden would show here.
  const visitorHtml = await (await page.request.get("/")).text();
  expect(visitorHtml).toContain("Fresh near you");
  expect(visitorHtml).not.toContain(requestTitle);
  const buyer = await signedInPage(browser, "BUYER");
  const buyerHtml = await (await buyer.request.get("/")).text();
  expect(buyerHtml).toContain("Fresh near you");
  expect(buyerHtml).not.toContain(requestTitle);
  await buyer.context().close();
});

test("a shared request link opens signed out", async ({ page }) => {
  const { requestId, requestTitle } = await seed();
  await page.goto(`/requests/${requestId}`);
  await expect(page).toHaveURL(new RegExp(`/requests/${requestId}$`));
  await expect(page.getByRole("heading", { name: requestTitle })).toBeVisible();
});

test.describe("phone 390", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("signed out: 2-up grid, 21px prices, banner, no boards", async ({ page }) => {
    const { listing, requestTitle } = await seed();
    await page.goto("/");
    expect(await columns(page)).toBe(2);
    const price = page.getByRole("link", { name: new RegExp(listing.title) }).getByText("GH₵3,200");
    expect(await price.evaluate((el) => getComputedStyle(el).fontSize)).toBe("21px");
    await expect(page.getByText(BANNER)).toBeVisible();
    await expect(page.getByText(requestTitle)).toHaveCount(0);
  });

  test("a seller gets the boards stacked under the grid", async ({ browser }) => {
    const { requestTitle } = await seed();
    const page = await signedInPage(browser, "SELLER", 390);
    await page.goto("/");
    const rail = page.getByRole("complementary", { name: "What buyers need" });
    await expect(rail.getByRole("link", { name: new RegExp(requestTitle) })).toBeVisible();
    expect((await rail.boundingBox())!.y).toBeGreaterThan((await itemsGrid(page).boundingBox())!.y);
    expect(await columns(page)).toBe(2);
    await page.context().close();
  });

  test("listing page: 36px price, seller name, chat button opens a chat", async ({ browser }) => {
    const { listing } = await seed();
    const page = await signedInPage(browser, "BUYER", 390);
    await page.goto(`/listings/${listing.id}`);
    await expect(page.getByRole("heading", { name: listing.title })).toBeVisible();
    const price = page.getByRole("main").getByText("GH₵3,200");
    await expect(price).toBeVisible();
    expect(await price.evaluate((el) => getComputedStyle(el).fontSize)).toBe("36px");
    await expect(page.getByText("Kwame Seller")).toBeVisible();
    await page.getByRole("button", { name: "Chat with seller" }).click();
    await expect(page).toHaveURL(/\/inbox\/[^/?]+$/);
    await page.context().close();
  });

  test("a sold listing says so and offers no chat", async ({ page }) => {
    const { listing } = await seed();
    await db.listing.update({ where: { id: listing.id }, data: { status: "SOLD" } });
    await page.goto(`/listings/${listing.id}`);
    await expect(page.getByText("This item has been sold.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Chat with seller" })).toHaveCount(0);
  });
});

for (const width of [360, 768, 1440]) {
  test(`no horizontal scroll at ${width}px on home, /listings and a listing`, async ({ page }) => {
    const { listing } = await seed();
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/", "/listings", `/listings/${listing.id}`]) {
      await page.goto(path);
      await expect(page.getByText(listing.title).first()).toBeVisible();
      expect(await overflow(page), path).toBeLessThanOrEqual(0);
    }
  });
}
