import { test, expect } from "@playwright/test";
import { db, newPhone, signUpBuyer } from "./fixtures";

test.afterAll(() => db.$disconnect());

test("fulfilling with an absurdly large price shows friendly copy instead of a 500", async ({ page }) => {
  const phone = newPhone();
  await signUpBuyer(page, phone, "Ama Buyer");
  const buyer = await db.user.findFirstOrThrow({ where: { phone: `+233${phone.slice(1)}` } });
  const category = await db.category.findFirstOrThrow({ where: { slug: "furniture" } });
  const region = await db.region.findFirstOrThrow({ where: { name: "Ashanti" } });
  const request = await db.request.create({
    data: {
      buyerId: buyer.id, title: "Big price sofa", categoryId: category.id, kind: "RETAIL", quantity: 1,
      regionId: region.id, condition: "ANY", neededBy: "FLEXIBLE", expiresAt: new Date(Date.now() + 30 * 86_400_000),
    },
  });

  await page.goto(`/requests/${request.id}`);
  await page.getByLabel("Price you paid (GH₵, optional)").fill("99999999999");
  await page.getByRole("button", { name: "Mark fulfilled" }).click();
  await expect(page).toHaveURL(/error=invalid_price/);
  await expect(page.getByText("That price is too large. Please check it and try again.")).toBeVisible();
  expect((await db.request.findUniqueOrThrow({ where: { id: request.id } })).status).toBe("OPEN");
});
