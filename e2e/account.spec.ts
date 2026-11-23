import { test, expect } from "@playwright/test";
import { db, tag } from "./fixtures";
import { signIn, signUp } from "./helpers/auth";

test.afterAll(() => db.$disconnect());
test.use({ viewport: { width: 390, height: 844 } });

const ghanaMobile = () => `024${Math.floor(1_000_000 + Math.random() * 9_000_000)}`;

test("sharing a phone with none saved asks for it, saves it, then shares", async ({ page }) => {
  const [seller, category, region] = await Promise.all([
    db.user.create({ data: { email: `seller.${tag()}@example.com`, name: "Esi Seller", roles: ["BUYER", "SELLER"], primaryRole: "SELLER" } }),
    db.category.findFirstOrThrow({ where: { slug: "furniture" } }),
    db.region.findFirstOrThrow({ where: { name: "Ashanti" } }),
  ]);
  const listing = await db.listing.create({
    data: { sellerId: seller.id, title: `Share test chair ${tag()}`, description: "", categoryId: category.id, pricePesewas: 50_000, condition: "NEW", regionId: region.id },
  });

  const { email } = await signUp(page, { role: "BUYER", name: "Kofi Buyer" });
  await page.goto(`/listings/${listing.id}`);
  await page.getByRole("button", { name: "Chat with seller" }).click();
  await expect(page).toHaveURL(/\/inbox\/[^/?]+$/);

  const phone = ghanaMobile();
  await expect(page.getByText(/Share your phone number with Esi Seller/)).toBeVisible();
  await page.getByLabel("Your phone number").fill(phone);
  await page.getByRole("button", { name: "Yes, share my number" }).click();
  await expect(page.getByText("You've shared your phone number in this chat.")).toBeVisible();
  expect((await db.user.findUniqueOrThrow({ where: { email } })).phone).toBe(`+233${phone.slice(1)}`);
});

test("sign out everywhere also signs out another browser", async ({ browser }) => {
  const a = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const b = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pageA = await a.newPage();
  const pageB = await b.newPage();

  const { email, password } = await signUp(pageA, { role: "BUYER" });
  await signIn(pageB, email, password);
  await pageB.goto("/account");
  await expect(pageB.getByRole("heading", { name: "Account" })).toBeVisible();

  await pageA.goto("/account");
  await expect(pageA.getByRole("link", { name: "Start selling" })).toHaveAttribute("href", "/seller/start");
  await expect(pageA.getByLabel("Add phone number (optional)")).toBeVisible();
  // A danger action: the first tap only asks; Cancel keeps you signed in.
  await pageA.getByRole("link", { name: "Sign out everywhere" }).click();
  await pageA.getByRole("link", { name: "Cancel" }).click();
  await expect(pageA).toHaveURL(/\/account$/);
  await pageA.getByRole("link", { name: "Sign out everywhere" }).click();
  await pageA.getByRole("button", { name: "Yes, sign out everywhere" }).click();
  await expect(pageA).toHaveURL(/localhost:3100\/$/);

  await pageB.goto("/account");
  await expect(pageB).toHaveURL(/\/account\?auth=signin&next=%2Faccount$/);
  // Devices were untrusted too: signing in again asks for a code.
  expect((await signIn(pageB, email, password, { open: false })).codeAsked).toBe(true);
  await a.close();
  await b.close();
});
