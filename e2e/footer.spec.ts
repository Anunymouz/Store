import { test, expect, type Page } from "@playwright/test";
import { seedFurnitureRequest, tag } from "./fixtures";

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const DRAFT = "Draft — to be reviewed by a lawyer before launch";

test("footer shows on home, listings and a request page", async ({ page }) => {
  const requestId = await seedFurnitureRequest(`Footer sofa ${tag()}`);
  for (const path of ["/", "/listings", `/requests/${requestId}`]) {
    await page.goto(path);
    const footer = page.getByRole("contentinfo");
    await expect(footer).toBeVisible();
    await expect(footer.getByRole("link", { name: "About us" })).toHaveAttribute("href", "/about");
    await expect(footer.getByRole("link", { name: "Privacy policy" })).toHaveAttribute("href", "/privacy");
    await expect(footer.getByText("© 2026 Needam · Made in Ghana")).toBeVisible();
  }
});

test("no social icons when none are configured", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("navigation", { name: "Follow us" })).toHaveCount(0);
  await expect(footer.getByRole("link", { name: /^Needam on / })).toHaveCount(0);
});

const PAGES = [
  ["/about", "About Needam", false],
  ["/how-it-works", "How Needam works", false],
  ["/help", "Help and contact", false],
  ["/privacy", "Privacy policy", true],
  ["/terms", "Terms and conditions", true],
] as const;

for (const [path, heading, draft] of PAGES) {
  test(`${path} loads with its heading${draft ? " and the draft notice" : ""}`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    if (draft) await expect(page.getByText(DRAFT, { exact: true })).toBeVisible();
    else await expect(page.getByText(DRAFT)).toHaveCount(0);
  });
}

test("footer links lead to the info pages", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  for (const [name, heading] of [
    ["About us", "About Needam"],
    ["Privacy policy", "Privacy policy"],
    ["Terms and conditions", "Terms and conditions"],
  ] as const) {
    await footer.getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await page.goto("/");
  }
});

for (const width of [360, 768, 1440]) {
  test(`no horizontal scroll at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/privacy", "/help"]) {
      await page.goto(path);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    }
  });
}

test("phone: footer clears the bottom bar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/about");
  const copyright = page.getByText("© 2026 Needam · Made in Ghana");
  await copyright.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const bar = await page.getByRole("navigation", { name: "Main" }).boundingBox();
  const line = await copyright.boundingBox();
  expect(bar && line && line.y + line.height <= bar.y).toBe(true);
});
