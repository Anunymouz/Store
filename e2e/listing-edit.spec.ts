import { test, expect, type Page } from "@playwright/test";
import { db, signUpSeller, tag } from "./fixtures";

test.afterAll(() => db.$disconnect());

const PNG = {
  name: "sofa.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  ),
};

/** Seeds a listing in Furniture / Kumasi, Ashanti, with `photos` photo rows, owned by the account with `email`. */
async function seedListing(email: string, title: string, photos = 2) {
  const seller = await db.user.findFirstOrThrow({ where: { email } });
  const category = await db.category.findFirstOrThrow({ where: { slug: "furniture" } });
  const town = await db.town.findFirstOrThrow({ where: { name: "Kumasi" } });
  return db.listing.create({
    data: {
      sellerId: seller.id, title, description: "Soft fabric", categoryId: category.id, pricePesewas: 250050, condition: "USED",
      regionId: town.regionId, townId: town.id,
      photos: { create: Array.from({ length: photos }, (_, i) => ({ ownerId: seller.id, path: `missing-${i}.png`, mime: "image/png", bytes: 1 })) },
    },
  });
}
const row = (page: Page, title: string) => page.getByRole("listitem").filter({ hasText: title });
const chosen = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).evaluate((el: HTMLSelectElement) => el.selectedOptions[0]?.text);

test.describe("editing a listing", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("a seller edits details and photos, and visitors see the change", async ({ page, browser }) => {
    const { email } = await signUpSeller(page);
    const title = `Grey sofa ${tag()}`;
    const listing = await seedListing(email, title);

    await page.goto("/seller/listings");
    await row(page, title).getByRole("link", { name: /^Edit / }).click();
    await expect(page).toHaveURL(new RegExp(`/listings/${listing.id}/edit$`));

    await expect(page.getByLabel("Title")).toHaveValue(title);
    await expect(page.getByLabel("Price (GH₵)")).toHaveValue("2,500.50");
    expect(await chosen(page, "Category")).toBe("Furniture");
    expect(await chosen(page, "Condition")).toBe("Used");
    expect(await chosen(page, "Region")).toBe("Ashanti");
    expect(await chosen(page, "Town")).toBe("Kumasi");

    const renamed = `Blue sofa ${tag()}`;
    await page.getByLabel("Title").fill(renamed);
    await page.getByLabel("Price (GH₵)").fill("2300");
    await page.getByRole("button", { name: "Remove photo 1" }).click();
    await page.getByLabel("Add photos").setInputFiles(PNG);
    await page.getByRole("button", { name: "Save changes" }).click();

    await expect(page).toHaveURL(/\/seller\/listings\?saved=1$/);
    await expect(page.locator("main").getByRole("status")).toHaveText("Your changes are saved.");
    await expect(page.locator("main").getByRole("status")).toBeInViewport();
    await expect(row(page, renamed)).toContainText("GH₵2,300");

    const visitor = await (await browser.newContext()).newPage();
    await visitor.goto(`/listings/${listing.id}`);
    await expect(visitor.getByRole("heading", { name: renamed })).toBeVisible();
    await expect(visitor.getByRole("list", { name: "Photos" }).getByRole("listitem")).toHaveCount(2);
    await expect(visitor.getByRole("link", { name: "Edit listing" })).toHaveCount(0);
    await visitor.context().close();
  });

  test("a rejected save keeps every choice, including removed photos", async ({ page }) => {
    const { email } = await signUpSeller(page);
    const listing = await seedListing(email, `Grey sofa ${tag()}`);
    await page.goto(`/listings/${listing.id}/edit`);
    await page.getByLabel("Category").selectOption({ label: "Vehicles" });
    await page.getByLabel("Condition").selectOption("NEW");
    await page.getByLabel("Region").selectOption({ label: "Greater Accra" });
    await page.getByLabel("Town").selectOption({ label: "Tema" });
    await page.getByRole("button", { name: "Remove photo 2" }).click();
    // Twice: the second failure resets the form from the first one's values.
    for (const bad of ["lots", "plenty"]) {
      await page.getByLabel("Price (GH₵)").fill(bad);
      // Wait for this save's own answer: the previous round's message is still on screen until it comes.
      const answered = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/edit")).then((r) => r.finished());
      await page.getByRole("button", { name: "Save changes" }).click();
      await answered;
      await expect(page.locator("main").getByRole("alert")).toContainText("We couldn't read that price");
      await expect(page.getByLabel("Price (GH₵)")).toHaveValue(bad);
      expect(await chosen(page, "Category")).toBe("Vehicles");
      expect(await chosen(page, "Condition")).toBe("New");
      expect(await chosen(page, "Region")).toBe("Greater Accra");
      expect(await chosen(page, "Town")).toBe("Tema");
      await expect(page.getByRole("button", { name: "Keep photo 2" })).toBeVisible();
    }
    await page.getByLabel("Price (GH₵)").fill("900");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page).toHaveURL(/saved=1$/);
    const saved = await db.listing.findUniqueOrThrow({ where: { id: listing.id }, include: { town: true, category: true, photos: true } });
    expect(saved).toMatchObject({ pricePesewas: 90000, condition: "NEW", town: { name: "Tema" }, category: { name: "Vehicles" } });
    expect(saved.photos).toHaveLength(1);
  });

  test("with six photos the picker waits until one is removed", async ({ page }) => {
    const { email } = await signUpSeller(page);
    const listing = await seedListing(email, `Grey sofa ${tag()}`, 6);
    await page.goto(`/listings/${listing.id}/edit`);
    await expect(page.getByLabel("Add photos")).toBeDisabled();
    await page.getByRole("button", { name: "Remove photo 1" }).click();
    await expect(page.getByLabel("Add photos")).toBeEnabled();
  });

  test("only the owner can open the edit page", async ({ page, browser }) => {
    const { email } = await signUpSeller(page);
    const listing = await seedListing(email, `Grey sofa ${tag()}`);
    await page.goto(`/listings/${listing.id}`);
    await expect(page.getByRole("link", { name: "Edit listing" })).toHaveAttribute("href", `/listings/${listing.id}/edit`);

    const other = await (await browser.newContext()).newPage();
    await signUpSeller(other, "Kofi Seller");
    await other.goto(`/listings/${listing.id}/edit`);
    await expect(other).toHaveURL(/\/seller\/listings\?error=forbidden$/);
    await expect(other.locator("main").getByRole("alert")).toHaveText("That isn't your listing.");
    await other.context().close();
  });

  test("Remove asks first; Cancel keeps the listing", async ({ page }) => {
    const { email } = await signUpSeller(page);
    const [keep, title] = [`Oak table ${tag()}`, `Grey sofa ${tag()}`];
    await seedListing(email, keep);
    const listing = await seedListing(email, title);
    await page.goto("/seller/listings");
    await row(page, title).getByRole("link", { name: /^Remove / }).click();
    await expect(page.getByRole("button", { name: "Yes, remove it" })).toHaveCount(1);
    await row(page, title).getByRole("link", { name: "Cancel" }).click();
    await expect(page.getByRole("button", { name: "Yes, remove it" })).toHaveCount(0);
    expect((await db.listing.findUniqueOrThrow({ where: { id: listing.id } })).status).toBe("ACTIVE");

    await row(page, title).getByRole("link", { name: /^Remove / }).click();
    await row(page, title).getByRole("button", { name: "Yes, remove it" }).click();
    await expect(row(page, title)).toHaveCount(0);
    await expect(row(page, keep)).toHaveCount(1);
    expect((await db.listing.findUniqueOrThrow({ where: { id: listing.id } })).status).toBe("REMOVED");
  });
});

for (const width of [360, 768, 1440]) {
  test(`no horizontal scroll at ${width}px on the edit page and the remove confirm`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const { email } = await signUpSeller(page);
    const listing = await seedListing(email, `Wide ${"x".repeat(60)} ${tag()}`, 6);
    for (const url of [`/listings/${listing.id}/edit`, `/seller/listings?confirm=${listing.id}`]) {
      await page.goto(url);
      await expect(page.getByRole("button", { name: /Save changes|Yes, remove it/ })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), url).toBeLessThanOrEqual(0);
    }
  });
}
