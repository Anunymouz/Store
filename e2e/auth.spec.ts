import { test, expect } from "@playwright/test";

import type { Page } from "@playwright/test";

const newPhone = () => `024${Math.floor(1_000_000 + Math.random() * 9_000_000)}`;
const phone = newPhone();

async function login(page: Page, p: string, next?: string) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  await page.getByLabel("Phone number").fill(p);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Verify" }).click();
}

async function onboard(page: Page, name: string, role: "Buy" | "Sell" | "Import") {
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel(role, { exact: true }).check();
  await page.getByRole("button", { name: "Continue" }).click();
}

test.describe("mobile auth", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("login, onboard as seller, log in again skips onboarding", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Phone number").fill(phone);
    await page.getByRole("button", { name: "Send code" }).click();
    await expect(page).toHaveURL(/\/login\/verify/);
    await page.getByLabel("6-digit code").fill("000000");
    await page.getByRole("button", { name: "Verify" }).click();

    await expect(page).toHaveURL(/\/onboarding$/);
    await page.getByLabel("Your name").fill("Ama Seller");
    await page.getByLabel("Sell", { exact: true }).check();
    await page.getByRole("button", { name: "Continue" }).click();

    await page.getByLabel("Furniture").check();
    await page.getByLabel("Ashanti").check();
    await page.getByRole("button", { name: "Save and continue" }).click();
    // /seller/feed is built in a later task, so only the URL is asserted here.
    await expect(page).toHaveURL(/\/seller\/feed/);

    // Log out (account page) then log in again.
    await page.context().clearCookies();
    await page.goto("/login");
    await page.getByLabel("Phone number").fill(phone);
    await page.getByRole("button", { name: "Send code" }).click();
    await page.getByLabel("6-digit code").fill("000000");
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page).toHaveURL(/\/seller\/feed/);
  });

  test("seller coverage requires a category", async ({ page }) => {
    await login(page, newPhone());
    await onboard(page, "Kofi Seller", "Sell");
    await page.getByLabel("Ashanti").check();
    await page.getByRole("button", { name: "Save and continue" }).click();
    await expect(page.getByText("Pick at least one category")).toBeVisible();
    await expect(page).toHaveURL(/\/onboarding/);
  });

  test("importer onboarding lands on seller feed", async ({ page }) => {
    await login(page, newPhone());
    await onboard(page, "Efua Importer", "Import");
    await page.getByLabel("Furniture").check();
    await page.getByRole("button", { name: "Save and continue" }).click();
    await expect(page).toHaveURL(/\/seller\/feed/);
  });

  test("onboarded seller is redirected away from /onboarding", async ({ page }) => {
    await login(page, newPhone());
    await onboard(page, "Yaw Seller", "Sell");
    await page.getByLabel("Furniture").check();
    await page.getByLabel("All Ghana").check();
    await page.getByRole("button", { name: "Save and continue" }).click();
    await expect(page).toHaveURL(/\/seller\/feed/); // wait for the save before navigating away
    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/seller\/feed/);
  });

  test("logout ends the session", async ({ page }) => {
    await login(page, newPhone());
    await onboard(page, "Abena Buyer", "Buy");
    await expect(page).toHaveURL(/localhost:3100\/$/);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: "Log out" }).click();
    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/login/);
  });

  test("open-redirect next is ignored", async ({ page }) => {
    await login(page, newPhone(), "//evil.com");
    await expect(page).toHaveURL(/localhost:3100\/onboarding$/);
    await page.context().clearCookies();
    await login(page, newPhone(), "/\t/evil.com");
    expect(new URL(page.url()).origin).toBe("http://localhost:3100");
  });

  test("wrong code shows friendly error", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Phone number").fill(`024${Math.floor(1_000_000 + Math.random() * 9_000_000)}`);
    await page.getByRole("button", { name: "Send code" }).click();
    await page.getByLabel("6-digit code").fill("123456");
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page.getByText("That code isn't right")).toBeVisible();
  });

  test("bottom nav visible with centre Request button", async ({ page }) => {
    await page.goto("/login");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toBeVisible();
    await expect(nav.locator('a[href="/requests/new"]')).toHaveAttribute("href", "/requests/new");
  });
});

test.describe("desktop shell", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("header has Post a request; bottom nav hidden", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("link", { name: "Post a request" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
  });
});

for (const width of [360, 768, 1440]) {
  test(`no horizontal scroll at ${width}px on /login`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/login");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
