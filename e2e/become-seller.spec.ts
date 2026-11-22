import { test, expect } from "@playwright/test";
import { db, newPhone, signUpBuyer } from "./fixtures";

test.afterAll(() => db.$disconnect());

test.use({ viewport: { width: 1280, height: 800 } });

test("a buyer clicks Sell, confirms on /seller/start, saves coverage and can post a listing", async ({ page }) => {
  const phone = newPhone();
  await signUpBuyer(page, phone, "Kojo Buyer");

  await page.getByRole("banner").getByRole("link", { name: "Sell", exact: true }).click();
  await expect(page).toHaveURL(/\/seller\/start\?next=%2Flistings%2Fnew$/);
  await expect(page.getByRole("heading", { name: "Start selling on Needam" })).toBeVisible();

  await page.getByRole("button", { name: "Start selling" }).click();
  await expect(page).toHaveURL(/\/seller\/coverage$/);
  const user = await db.user.findFirstOrThrow({ where: { phone: `+233${phone.slice(1)}` } });
  expect(user.roles).toContain("SELLER");

  await page.getByLabel("Furniture", { exact: true }).check();
  await page.getByLabel("Ashanti", { exact: true }).check();
  await page.getByRole("button", { name: "Save coverage" }).click();
  await expect(page).toHaveURL(/\/seller\/feed$/);

  await page.goto("/listings/new");
  await expect(page).toHaveURL(/\/listings\/new$/);
});
