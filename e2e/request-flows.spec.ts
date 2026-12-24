import { test, expect, type Browser, type Locator, type Page } from "@playwright/test";
import { db, seedFurnitureRequest, signUpSeller, tag } from "./fixtures";
import { signUp } from "./helpers/auth";

/** Signboard request and seller flows (spec §3, Plan 2 Task 12). */

test.afterAll(() => db.$disconnect());

const TEAL = "rgb(11, 122, 111)";
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const style = (loc: Locator, prop: "backgroundColor" | "fontSize" | "fontFamily" | "borderTopLeftRadius" | "position") =>
  loc.evaluate((el, p) => getComputedStyle(el)[p], prop);
/** The background of the request board an element sits in. */
const boardBg = (loc: Locator) => loc.evaluate((el) => getComputedStyle(el.closest("[data-board]")!).backgroundColor);
/** The chip (label) a checkbox or radio sits in. */
const chip = (loc: Locator) => loc.locator("xpath=ancestor::label[1]");

async function newPage(browser: Browser, width: number): Promise<Page> {
  return (await browser.newContext({ viewport: { width, height: 844 } })).newPage();
}

/** A signed-up buyer who owns one open request with one offer of GH₵2,800 from a seeded seller. */
async function buyerWithOffer(page: Page) {
  const { email } = await signUp(page, { role: "BUYER", name: "Abena Buyer" });
  const t = tag();
  const [buyer, category, region, seller] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { email } }),
    db.category.findFirstOrThrow({ where: { slug: "furniture" } }),
    db.region.findFirstOrThrow({ where: { name: "Ashanti" } }),
    db.user.create({ data: { email: `offer.seller.${t}@example.com`, name: "Yaw Seller", roles: ["SELLER"], primaryRole: "SELLER" } }),
  ]);
  const title = `Wooden bunk bed ${t}`;
  const request = await db.request.create({
    data: {
      buyerId: buyer.id, title, categoryId: category.id, kind: "RETAIL", quantity: 1, budgetMaxPesewas: 300_000,
      regionId: region.id, condition: "ANY", neededBy: "FLEXIBLE", expiresAt: new Date(Date.now() + 30 * 86_400_000),
    },
  });
  await db.offer.create({ data: { requestId: request.id, sellerId: seller.id, pricePesewas: 280_000, note: "Solid wood, can deliver.", availability: "This week" } });
  return { id: request.id, title };
}

test.describe("phone 390", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("request form: one column, Retail/Wholesale radios, sticky button, no shell around the task", async ({ page }) => {
    await page.goto("/requests/new");
    await signUp(page, { role: "BUYER", name: "Efua Buyer", open: false });
    await expect(page).toHaveURL(/\/requests\/new$/);

    await page.getByText("Add photos, quantity or details").click();
    const retail = page.getByRole("radio", { name: "Retail" });
    const wholesale = page.getByRole("radio", { name: "Wholesale" });
    await expect(retail).toBeChecked();
    await expect(wholesale).not.toBeChecked();
    for (const r of [retail, wholesale]) expect((await chip(r).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await wholesale.check();
    await expect(wholesale).toBeChecked();
    await expect(retail).not.toBeChecked();

    // A single column on the phone.
    const x = async (label: string) => (await page.getByLabel(label, { exact: true }).boundingBox())!.x;
    expect(await x("Budget (GH₵)")).toBe(await x("Quantity"));
    expect(await x("Category")).toBe(await x("What do you need?"));

    // The primary button stays on screen; the search, bottom bar and footer step aside, leaving a way out.
    await expect(page.getByRole("button", { name: "Put up my sign" })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
    await expect(page.getByRole("contentinfo")).toBeHidden();
    await expect(page.getByRole("button", { name: "Search Needam" })).toBeHidden();
    await expect(page.getByRole("link", { name: "Leave without posting" })).toHaveAttribute("href", "/");
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });

  test("request page: the board is the hero; offers are cards with 21px prices", async ({ page }) => {
    const { id, title } = await buyerWithOffer(page);
    await page.goto(`/requests/${id}`);
    const h1 = page.getByRole("heading", { level: 1, name: title });
    await expect(h1).toBeVisible();
    expect(await boardBg(h1)).toBe(TEAL);
    const hero = h1.locator("xpath=ancestor::*[@data-board][1]");
    await expect(hero.getByText("Retail · Ashanti")).toBeVisible();
    await expect(hero.getByText("Up to GH₵3,000")).toBeVisible();

    const offers = page.getByRole("region", { name: "Offers" });
    const price = offers.getByText("GH₵2,800", { exact: true });
    await expect(price).toBeVisible();
    expect(await style(price, "fontSize")).toBe("21px");
    expect(await style(price, "fontFamily")).toContain("Bricolage");
    await expect(offers.getByText("Yaw Seller")).toBeVisible();
    await expect(offers.getByRole("button", { name: "Chat" })).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });

  test("my requests are boards", async ({ page }) => {
    const { title } = await buyerWithOffer(page);
    await page.goto("/me/requests");
    const board = page.getByRole("link", { name: new RegExp(title) });
    await expect(board).toBeVisible();
    expect(await boardBg(board)).toBe(TEAL);
    await expect(board.getByText("1 offer", { exact: true })).toBeVisible();
  });

  test("seller feed: boards and the Offers left today chip; coverage as chips", async ({ page }) => {
    const title = `Feed board ${tag()}`;
    await seedFurnitureRequest(title);
    await signUpSeller(page, "Kofi Seller");
    await expect(page.getByRole("heading", { level: 1, name: "Buyer requests for you" })).toBeVisible();
    await expect(page.getByText("Offers left today: 5")).toBeVisible();
    const board = page.getByRole("link", { name: new RegExp(title) });
    await page.mouse.move(0, 0); // the last click may have left the pointer on the board, which darkens on hover
    await expect.poll(() => boardBg(board)).toBe(TEAL);
    await expect(page.getByRole("navigation", { name: "Seller" }).getByRole("link", { name: "Buyer requests" })).toHaveAttribute("aria-current", "page");
    expect(await overflow(page)).toBeLessThanOrEqual(0);

    await page.goto("/seller/coverage");
    const furniture = page.getByLabel("Furniture", { exact: true });
    const eastern = page.getByLabel("Eastern", { exact: true });
    await expect(furniture).toBeChecked();
    for (const c of [chip(furniture), chip(eastern)]) {
      await expect(c).toBeVisible();
      expect((await c.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(parseFloat(await style(c, "borderTopLeftRadius"))).toBeGreaterThanOrEqual(22);
    }
    expect(await style(chip(furniture), "backgroundColor")).toBe(TEAL);
    expect(await style(chip(eastern), "backgroundColor")).toBe("rgb(255, 255, 255)");
    await eastern.check();
    await expect.poll(() => style(chip(eastern), "backgroundColor")).toBe(TEAL); // after the colour transition
    // Wholesale is its own chip per category, named so it is never mistaken for the category itself.
    await expect(page.getByLabel("Furniture wholesale", { exact: true })).not.toBeChecked();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
});

test.describe("laptop 1440", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("request page offer prices are 24px; the form button sits in the flow", async ({ page }) => {
    const { id } = await buyerWithOffer(page);
    await page.goto(`/requests/${id}`);
    const price = page.getByRole("region", { name: "Offers" }).getByText("GH₵2,800", { exact: true });
    await expect(price).toBeVisible();
    expect(await style(price, "fontSize")).toBe("24px");

    await page.goto("/requests/new");
    await expect(page.getByRole("radio", { name: "Flexible" })).toBeChecked();
    const bar = page.getByRole("button", { name: "Put up my sign" }).locator("xpath=..");
    expect(await style(bar, "position")).toBe("static");
  });
});

for (const width of [360, 768, 1440]) {
  test(`no horizontal scroll at ${width}px on the request form and a request page`, async ({ browser }) => {
    const page = await newPage(browser, width);
    const { id } = await buyerWithOffer(page);
    for (const path of ["/requests/new", `/requests/${id}`, "/me/requests"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await overflow(page), path).toBeLessThanOrEqual(0);
    }
    await page.context().close();
  });
}
