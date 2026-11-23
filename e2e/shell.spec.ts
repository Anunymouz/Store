import { test, expect, type Page } from "@playwright/test";

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

const SIZES = [
  ["phone", { width: 390, height: 844 }],
  ["tablet", { width: 768, height: 1024 }],
  ["laptop", { width: 1440, height: 900 }],
] as const;

for (const [name, size] of SIZES) {
  test.describe(`shell at ${name} (${size.width})`, () => {
    test.use({ viewport: size });

    test("search pill present, no horizontal scroll, bottom bar only below 1024", async ({ page }) => {
      await page.goto("/");
      const header = page.getByRole("banner");
      await expect(header.getByRole("link", { name: "Needam home" })).toBeVisible();

      const signIn = header.getByRole("link", { name: "Sign in" });
      await expect(signIn).toBeVisible();
      await expect(signIn).toHaveAttribute("href", /^\/\?auth=signin$/);

      if (size.width < 768) {
        await expect(page.getByRole("button", { name: "Search Needam" })).toBeVisible();
      } else {
        const pill = page.getByRole("search", { name: "Search Needam" });
        await expect(pill).toBeVisible();
        await expect(pill.getByLabel("What")).toBeVisible();
        await expect(pill.getByLabel("Where")).toBeVisible();
        await expect(pill.getByLabel("Budget")).toBeVisible();
        await expect(pill.getByRole("button", { name: "Search" })).toBeVisible();
      }

      const tabs = page.getByRole("navigation", { name: "Categories" });
      await expect(tabs).toBeVisible();
      await expect(tabs.getByRole("link", { name: "All" })).toHaveAttribute("aria-current", "page");

      const bottom = page.getByRole("navigation", { name: "Main" });
      if (size.width >= 1024) {
        await expect(bottom).toBeHidden();
        await expect(header.getByRole("link", { name: "Sell", exact: true })).toBeVisible();
        await expect(header.getByRole("link", { name: "Post a request" })).toBeVisible();
      } else {
        await expect(bottom).toBeVisible();
        await expect(bottom.getByRole("link", { name: /Request/ })).toHaveAttribute("href", "/requests/new");
      }

      expect(await overflow(page)).toBeLessThanOrEqual(0);
    });
  });
}

test.describe("phone search sheet", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("opens the sheet and submits What and Where", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Search Needam" }).click();
    const sheet = page.getByRole("dialog", { name: "Search Needam" });
    await expect(sheet).toBeVisible();
    await sheet.getByLabel("What").fill("sofa");
    await sheet.getByLabel("Where").selectOption({ label: "Ashanti" });
    await sheet.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/\/\?q=sofa&region=ashanti$/);
    await expect(sheet).toBeHidden();
    await expect(page.getByRole("button", { name: "Search Needam" })).toContainText("sofa");
  });

  test("category tabs scroll inside their own row", async ({ page }) => {
    await page.goto("/");
    const tabs = page.getByRole("navigation", { name: "Categories" });
    const scrolls = await tabs.evaluate((el) => el.scrollWidth > el.clientWidth);
    expect(scrolls).toBe(true);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
});

test.describe("laptop search pill", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("submits What, Where and Budget to / and keeps them filled", async ({ page }) => {
    await page.goto("/");
    const pill = page.getByRole("search", { name: "Search Needam" });
    await pill.getByLabel("What").fill("sofa");
    await pill.getByLabel("Where").selectOption({ label: "Ashanti" });
    await pill.getByLabel("Budget").fill("1500");
    await pill.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/\/\?q=sofa&region=ashanti&max=1500$/);
    await expect(pill.getByLabel("What")).toHaveValue("sofa");
    await expect(pill.getByLabel("Where")).toHaveValue("ashanti");
    await expect(pill.getByLabel("Budget")).toHaveValue("1500");
  });

  test("a category tab becomes active and keeps the search", async ({ page }) => {
    await page.goto("/?q=sofa");
    const tabs = page.getByRole("navigation", { name: "Categories" });
    await tabs.getByRole("link", { name: "Furniture" }).click();
    await expect(page).toHaveURL(/\/\?q=sofa&category=/);
    await expect(tabs.getByRole("link", { name: "Furniture" })).toHaveAttribute("aria-current", "page");
    await expect(tabs.getByRole("link", { name: "All" })).not.toHaveAttribute("aria-current", "page");
  });
});
