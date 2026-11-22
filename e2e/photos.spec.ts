import { test, expect } from "@playwright/test";
import { db, newPhone, signUpSeller } from "./fixtures";

test.afterAll(() => db.$disconnect());

test("picking too many listing photos shows friendly copy before submit", async ({ page }) => {
  await signUpSeller(page, newPhone());
  await page.goto("/listings/new");
  await page.waitForLoadState("networkidle"); // let React hydrate before the input listener matters
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
  const files = Array.from({ length: 7 }, (_, i) => ({ name: `p${i}.png`, mimeType: "image/png", buffer: png }));
  await page.getByLabel("Photos").setInputFiles(files);
  await expect(page.getByRole("alert").filter({ hasText: "You can add up to 6 photos" })).toBeVisible();
  expect(await page.getByLabel("Photos").evaluate((el: HTMLInputElement) => el.files?.length)).toBe(0);
});
