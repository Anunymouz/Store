import { test, expect, type Page } from "@playwright/test";
import { db, newPhone, signUpBuyer, signUpSeller } from "./fixtures";

test.afterAll(() => db.$disconnect());

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test("manifest is installable", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.ok()).toBe(true);
  const m = await res.json();
  expect(m).toMatchObject({ name: "Needam", display: "standalone", theme_color: "#0B7A6F", background_color: "#0B7A6F" });
  const sizes = m.icons.map((i: { sizes: string; purpose?: string }) => `${i.sizes}:${i.purpose ?? "any"}`);
  expect(sizes).toEqual(expect.arrayContaining(["192x192:any", "512x512:any", "512x512:maskable"]));
  for (const icon of m.icons) expect((await request.get(icon.src)).ok()).toBe(true);
});

test("page declares the theme colour", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#0B7A6F");
});

test.describe("splash", () => {
  // These tests start with no "seen" flag, unlike the default storage state.
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const [name, size] of [
    ["phone", { width: 390, height: 844 }],
    ["desktop", { width: 1440, height: 900 }],
  ] as const) {
    test.describe(name, () => {
      test.use({ viewport: size });

      test("first visit shows it; Skip dismisses it; a second visit does not", async ({ page }) => {
        await page.goto("/");
        const splash = page.getByTestId("splash");
        await expect(splash).toBeVisible();
        await expect(splash.getByText("needam")).toBeVisible();
        const box = await splash.boundingBox();
        expect(box).toMatchObject({ x: 0, y: 0, width: size.width, height: size.height });
        // The page loads underneath.
        await expect(page.getByRole("heading", { name: "What buyers need" })).toBeAttached();
        await splash.getByRole("button", { name: "Skip" }).click();
        await expect(splash).toHaveCount(0);

        await page.reload();
        await expect(page.getByRole("heading", { name: "What buyers need" })).toBeVisible();
        await expect(page.getByTestId("splash")).toHaveCount(0);
      });
    });
  }

  test.describe("desktop keys", () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    for (const key of ["Escape", "Enter"]) {
      test(`${key} dismisses it`, async ({ page }) => {
        await page.goto("/");
        await expect(page.getByTestId("splash")).toBeVisible();
        await page.keyboard.press(key);
        await expect(page.getByTestId("splash")).toHaveCount(0);
      });
    }

    test("mark is 1.5x larger at desktop width and the tagline stays on one line", async ({ page }) => {
      await page.goto("/");
      const svg = page.getByTestId("splash").locator("svg");
      expect((await svg.boundingBox())?.width).toBeCloseTo(168, 0);
      const tagline = page.getByTestId("splash").getByText("Say what you need. Sellers come to you.");
      expect((await tagline.boundingBox())!.height).toBeLessThan(40);
    });
  });

  for (const width of [320, 360]) {
    test.describe(`narrow phone ${width}px`, () => {
      test.use({ viewport: { width, height: 740 } });

      test("the splash tagline wraps instead of overflowing", async ({ page }) => {
        await page.goto("/");
        const splash = page.getByTestId("splash");
        await expect(splash).toBeVisible();
        const tagline = splash.getByText("Say what you need. Sellers come to you.");
        const box = (await tagline.boundingBox())!;
        // Stays inside the 16px page padding, and may wrap: nowrap overflows with wider fonts or larger text sizes.
        expect(box.x).toBeGreaterThanOrEqual(16);
        expect(box.x + box.width).toBeLessThanOrEqual(width - 16);
        expect(await tagline.evaluate((el) => getComputedStyle(el).whiteSpace)).toBe("normal");
        expect(await splash.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      });
    });
  }

  test.describe("reduced motion", () => {
    test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });

    test("shows the final frame with no running animations", async ({ page }) => {
      await page.goto("/");
      const splash = page.getByTestId("splash");
      await expect(splash).toBeVisible();
      await expect(splash.getByText("Say what you need. Sellers come to you.")).toBeVisible();
      expect(await splash.evaluate((el) => el.ownerDocument.getAnimations().filter((a) => el.contains((a.effect as KeyframeEffect).target)).length)).toBe(0);
      await expect(splash).toHaveCount(0, { timeout: 5000 }); // then it fades out on its own
    });
  });

  test("an unreadable localStorage does not break the page", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } });
    });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "What buyers need" })).toBeVisible();
  });
});

for (const width of [360, 768, 1440]) {
  test(`no horizontal scroll at ${width}px on /inbox and /account`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width, height: 800 } });
    const page = await ctx.newPage();
    await signUpBuyer(page, newPhone());
    for (const path of ["/inbox", "/account"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    }
    await ctx.close();
  });
}

test("account page: details, seller links and log out", async ({ browser }) => {
  const phone = newPhone();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await signUpSeller(page, phone, "Esi Seller");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Account" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByText(`+233${phone.slice(1)}`)).toBeVisible();
  await expect(page.getByText("Esi Seller")).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit coverage" })).toHaveAttribute("href", "/seller/coverage");
  await expect(page.getByRole("link", { name: "My listings" })).toHaveAttribute("href", "/seller/listings");
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login/);
  await ctx.close();
});

test("desktop header shows the unread notification count", async ({ browser }) => {
  const phone = newPhone();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await signUpBuyer(page, phone);
  const user = await db.user.findUniqueOrThrow({ where: { phone: `+233${phone.slice(1)}` } });
  await db.notification.createMany({ data: [{ userId: user.id, type: "NEW_OFFER", payload: { requestId: "x", requestTitle: "Sofa", pricePesewas: 100 } }, { userId: user.id, type: "NEW_MESSAGE", payload: { conversationId: "x", preview: "hi" } }] });
  await page.goto("/");
  await expect(page.getByRole("banner").getByTestId("unread-count")).toHaveText("2");
  await page.goto("/notifications");
  await page.getByRole("button", { name: "Mark all as read" }).click();
  await expect(page.getByRole("button", { name: "Mark all as read" })).toHaveCount(0);
  await expect(page.getByTestId("unread-count")).toHaveCount(0);
  await ctx.close();
});
