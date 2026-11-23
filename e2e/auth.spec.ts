import { createHash, randomBytes } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import { db } from "./fixtures";
import { PASSWORD, TEST_CODE, authCard, freshIp, newEmail, signIn, signUp } from "./helpers/auth";

test.afterAll(() => db.$disconnect());
test.beforeEach(({ context }) => freshIp(context));

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test.describe(`auth card at ${viewport.width}`, () => {
    test.use({ viewport });

    test("sign up as a seller from home: the card works over the page, closes, then coverage", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("banner").getByRole("link", { name: "Sign in" }).click();
      await expect(page).toHaveURL(/\/\?auth=signin$/);
      const card = authCard(page);
      await expect(card.getByRole("heading", { name: "Welcome back" })).toBeVisible();
      expect(await overflow(page)).toBeLessThanOrEqual(0);

      await card.getByRole("link", { name: "Create account" }).click();
      await expect(page).toHaveURL(/\/\?auth=signup$/);
      await card.getByText("I sell", { exact: true }).click();
      const email = newEmail("seller");
      await card.getByLabel("Email").fill(email);
      await card.getByLabel("Create a password").fill(PASSWORD);
      await card.getByRole("button", { name: "Continue" }).click();

      // Code step on the same page; the email is masked and never in the URL.
      await expect(page).toHaveURL(/\/\?auth=code$/);
      expect(page.url()).not.toContain("example.com");
      await expect(card.getByText(`${email[0]}•••@example.com`)).toBeVisible();
      await card.getByLabel("6-digit code").fill(TEST_CODE);
      await card.getByLabel("Your name").fill("Esi Seller");
      await card.getByRole("button", { name: "Verify and continue" }).click();

      await expect(authCard(page)).toHaveCount(0);
      await expect(page).toHaveURL(/\/seller\/coverage$/);
      await expect(page.getByLabel("Furniture", { exact: true })).toBeVisible();
    });

    test("a new browser needs the code; the same browser later does not", async ({ browser }) => {
      const setup = await browser.newContext({ viewport });
      const { email } = await signUp(await setup.newPage(), { role: "BUYER" });
      await setup.close();

      const ctx = await browser.newContext({ viewport });
      const page = await ctx.newPage();
      expect((await signIn(page, email)).codeAsked).toBe(true);
      await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toHaveCount(0);

      await ctx.clearCookies({ name: "sid" }); // signed out, device still trusted
      expect((await signIn(page, email)).codeAsked).toBe(false);
      await ctx.close();
    });

    test("a signed-out visit to /requests/new opens the card on that page, then shows the form", async ({ page }) => {
      const { email } = await signUp(page, { role: "BUYER" });
      await page.context().clearCookies({ name: "sid" });

      await page.goto("/requests/new");
      await expect(page).toHaveURL(/\/requests\/new\?auth=signin&next=%2Frequests%2Fnew$/);
      await expect(authCard(page)).toBeVisible();
      await expect(page.getByRole("heading", { name: "Sign in to continue" })).toBeAttached();
      await signIn(page, email, PASSWORD, { open: false });
      await expect(page).toHaveURL(/\/requests\/new$/);
      await expect(page.getByLabel("What do you need?")).toBeVisible();
    });

    test("wrong password and unknown email show the identical message", async ({ page, browser }) => {
      const setup = await browser.newContext();
      const { email } = await signUp(await setup.newPage(), { role: "BUYER" });
      await setup.close();

      const attempt = async (who: string) => {
        await page.goto("/?auth=signin");
        const card = authCard(page);
        await card.getByLabel("Email").fill(who);
        await card.getByLabel("Password", { exact: true }).fill("not the password");
        await card.getByRole("button", { name: "Sign in", exact: true }).click();
        await expect(card.getByRole("alert")).toBeVisible();
        return { text: await card.getByRole("alert").textContent(), url: page.url() };
      };
      const wrong = await attempt(email);
      const unknown = await attempt(newEmail("nobody"));
      expect(wrong.text).toBe("Email or password is wrong.");
      expect(unknown).toEqual(wrong);
    });

    test("Esc and the close button remove only the card's params", async ({ page }) => {
      await page.goto("/listings?condition=USED");
      await page.getByRole("banner").getByRole("link", { name: "Sign in" }).click();
      await expect(authCard(page)).toBeVisible();
      await expect(page.getByLabel("Email")).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(authCard(page)).toHaveCount(0);
      await expect(page).toHaveURL(/\/listings\?condition=USED$/);
      // Focus goes back to what opened the card.
      await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toBeFocused();

      await page.goto("/listings?condition=USED&auth=signup");
      await authCard(page).getByRole("link", { name: "Close" }).click();
      await expect(authCard(page)).toHaveCount(0);
      await expect(page).toHaveURL(/\/listings\?condition=USED$/);

      // The Close link also gives focus back to the opener.
      await page.getByRole("banner").getByRole("link", { name: "Sign in" }).click();
      await expect(authCard(page).getByLabel("Email")).toBeFocused();
      await authCard(page).getByRole("link", { name: "Close" }).click();
      await expect(authCard(page)).toHaveCount(0);
      await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toBeFocused();
    });

    test("focus stays inside the card", async ({ page }) => {
      await page.goto("/?auth=signin");
      await expect(authCard(page).getByLabel("Email")).toBeFocused();
      for (let i = 0; i < 15; i++) {
        await page.keyboard.press("Tab");
        expect(await page.evaluate(() => Boolean(document.activeElement?.closest("dialog.auth-card")))).toBe(true);
      }
      for (let i = 0; i < 15; i++) {
        await page.keyboard.press("Shift+Tab");
        expect(await page.evaluate(() => Boolean(document.activeElement?.closest("dialog.auth-card")))).toBe(true);
      }
    });
  });
}

test.describe("auth card details", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("/login?next=//evil.com lands on the same origin", async ({ page }) => {
    await page.goto("/login?next=//evil.com");
    expect(new URL(page.url()).origin).toBe("http://localhost:3100");
    await expect(page).toHaveURL(/\/\?auth=signin$/);
    await page.goto(`/login?next=${encodeURIComponent("/\t/evil.com")}`);
    expect(new URL(page.url()).origin).toBe("http://localhost:3100");
    await page.goto(`/login?next=${encodeURIComponent("/requests/new")}`);
    await expect(page).toHaveURL(/\/\?auth=signin&next=%2Frequests%2Fnew$/);
    await expect(authCard(page)).toBeVisible();
  });

  test("closing the card on a page that needs an account goes home", async ({ page }) => {
    await page.goto("/requests/new");
    await expect(page).toHaveURL(/\/requests\/new\?auth=signin/);
    await expect(authCard(page).getByLabel("Email")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/localhost:3100\/$/);
    await expect(authCard(page)).toHaveCount(0);
  });

  test("forgot password: same message for any email, then a new password signs in", async ({ page, browser }) => {
    const setup = await browser.newContext();
    const { email } = await signUp(await setup.newPage(), { role: "BUYER" });
    await setup.close();

    await page.goto("/?auth=signin");
    const card = authCard(page);
    await card.getByRole("link", { name: "Forgot password?" }).click();
    await expect(card.getByRole("heading", { name: "Reset your password" })).toBeVisible();
    await card.getByLabel("Email").fill(email);
    await card.getByRole("button", { name: "Send code" }).click();
    await expect(card.getByText("If an account exists for that email, we sent a code.")).toBeVisible();
    await card.getByLabel("6-digit code").fill(TEST_CODE);
    await card.getByLabel("New password").fill("a whole new passphrase");
    await card.getByRole("button", { name: "Save password and sign in" }).click();
    await expect(authCard(page)).toHaveCount(0);
    await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toHaveCount(0);
  });

  test("a wrong code shows the binding message", async ({ page }) => {
    await page.goto("/?auth=signup");
    const card = authCard(page);
    await card.getByText("I want to buy", { exact: true }).click();
    await card.getByLabel("Email").fill(newEmail("wrongcode"));
    await card.getByLabel("Create a password").fill(PASSWORD);
    await card.getByRole("button", { name: "Continue" }).click();
    await card.getByLabel("6-digit code").fill("123456");
    await card.getByLabel("Your name").fill("Ama");
    await card.getByRole("button", { name: "Verify and continue" }).click();
    await expect(card.getByRole("alert")).toHaveText("That code didn't work. Check it or ask for a new one.");
  });

  test("a signed-in user with no role gets the role card, then the form", async ({ page, context }) => {
    const user = await db.user.create({ data: { email: newEmail("norole"), name: "Gifty" } });
    const token = randomBytes(32).toString("base64url");
    await db.session.create({
      data: { userId: user.id, tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 86_400_000) },
    });
    await context.addCookies([{ name: "sid", value: token, url: "http://localhost:3100" }]);

    await page.goto("/requests/new");
    await expect(page).toHaveURL(/\/requests\/new\?auth=role&next=%2Frequests%2Fnew$/);
    const card = authCard(page);
    await expect(card.getByRole("heading", { name: "What brings you to Needam?" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "One more step" })).toBeAttached(); // placeholder underneath
    expect(await card.locator('input[name="role"]:checked').count()).toBe(0); // no preselected role
    for (const tile of ["I want to buy", "I sell", "I import in bulk"]) await expect(card.getByText(tile, { exact: true })).toBeVisible();
    await card.getByText("I want to buy", { exact: true }).click();
    await card.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/requests\/new$/);
    await expect(page.getByLabel("What do you need?")).toBeVisible();
    expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).primaryRole).toBe("BUYER");
  });

  test("Google and Apple say Coming soon when not configured", async ({ page }) => {
    await page.goto("/?auth=signup");
    const card = authCard(page);
    await expect(card.getByText("Continue with Google")).toBeVisible();
    await expect(card.getByText("Continue with Apple")).toBeVisible();
    await expect(card.getByText("Coming soon")).toHaveCount(2);
    await expect(card.locator('a[href^="/auth/"]')).toHaveCount(0);
  });

  test("an OAuth failure shows the friendly message", async ({ page }) => {
    await page.goto("/?auth=signin&error=oauth_failed");
    await expect(authCard(page).getByRole("alert")).toHaveText("Google or Apple sign-in didn't work. Try again or use email.");
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });

  test("email sign-up works end to end", async ({ page }) => {
    await page.goto("/?auth=signup");
    const card = page.locator("dialog.auth-card");
    await expect(card).toBeVisible();
    await card.getByText("I want to buy", { exact: true }).click();
    await card.getByLabel("Email").fill(newEmail("nojs"));
    await card.getByLabel("Create a password").fill(PASSWORD);
    await card.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/\?auth=code$/);
    await card.getByLabel("6-digit code").fill(TEST_CODE);
    await card.getByLabel("Your name").fill("Kwame NoJS");
    await card.getByRole("button", { name: "Verify and continue" }).click();
    await expect(page).toHaveURL(/localhost:3100\/$/);
    await expect(page.locator("dialog.auth-card")).toHaveCount(0);
    const cookies = await page.context().cookies();
    expect(cookies.find((c) => c.name === "sid")?.httpOnly).toBe(true);
    expect(cookies.find((c) => c.name === "nd_dev")?.httpOnly).toBe(true);
    expect(cookies.some((c) => c.name === "nd_pending" || c.name === "nd_auth_email")).toBe(false);
  });
});

for (const width of [360, 768, 1440]) {
  test(`no horizontal scroll at ${width}px with the card open`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/?auth=signup");
    await expect(authCard(page)).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}
