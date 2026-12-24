import { test, expect } from "@playwright/test";
import { db, newPhone, signUpBuyer, signUpSeller, tag } from "./fixtures";

test.afterAll(() => db.$disconnect());
test.use({ viewport: { width: 390, height: 844 } });

test("buyer and seller: request, offer, chat, share number, fulfil", async ({ browser }) => {
  const buyerPhone = newPhone();
  const title = `Core loop sofa ${tag()}`;
  const buyerCtx = await browser.newContext();
  const sellerCtx = await browser.newContext();
  const buyer = await buyerCtx.newPage();
  const seller = await sellerCtx.newPage();

  // The seller joins first so the new request notifies them.
  await signUpSeller(seller);
  const { email: buyerEmail } = await signUpBuyer(buyer, "Kofi Buyer");
  // A saved phone, so "Share my phone number" is one confirm step (asking for it is covered in account.spec).
  await db.user.update({ where: { email: buyerEmail }, data: { phone: `+233${buyerPhone.slice(1)}` } });

  // Buyer posts a request.
  await buyer.goto("/requests/new");
  await buyer.getByLabel("What do you need?").fill(title);
  await expect(buyer.getByLabel("Category").locator("option:checked")).toHaveText("Furniture"); // auto-suggested
  await buyer.getByLabel("Budget (GH₵)").fill("3k");
  await buyer.getByRole("radio", { name: "Kumasi" }).check();
  await buyer.getByRole("button", { name: "Put up my sign" }).click();
  await expect(buyer.getByRole("heading", { name: "Your sign is up" })).toBeVisible();
  await expect(buyer).toHaveURL(/\/requests\/(?!new)[^/]+$/);
  const requestUrl = buyer.url();

  // Seller is notified, sees it in the feed and makes an offer.
  await seller.goto("/notifications");
  await expect(seller.getByRole("link", { name: new RegExp(`New request in Ashanti: ${title}`) })).toBeVisible();
  await seller.goto("/seller/feed");
  await seller.getByRole("link", { name: new RegExp(title) }).click();
  await seller.getByLabel("Your price (GH₵)").fill("2800");
  await seller.getByLabel("Note to the buyer").fill("Grey 3-seater, can deliver.");
  await seller.getByLabel("Availability").fill("This week");
  await seller.getByRole("button", { name: "Send offer" }).click();
  await expect(seller.getByText("Your offer: GH₵2,800")).toBeVisible();

  // Buyer sees the offer and the unread count, then opens a chat and writes.
  await buyer.goto(requestUrl);
  await expect(buyer.getByText("GH₵2,800", { exact: true })).toBeVisible();
  await expect(buyer.getByRole("navigation", { name: "Main" }).getByTestId("unread-count")).toHaveText("1");
  await buyer.getByRole("button", { name: "Chat" }).click();
  await expect(buyer).toHaveURL(/\/inbox\/[^/]+$/);
  await buyer.getByLabel("Message").fill("Hello, is the sofa still available?");
  await buyer.getByRole("button", { name: "Send" }).click();
  await expect(buyer.getByText("Hello, is the sofa still available?")).toBeVisible();

  // Seller sees it unread in the inbox, opens it and replies; they cannot see a phone number.
  await seller.goto("/inbox");
  await expect(seller.getByText("New", { exact: true })).toBeVisible();
  await seller.getByRole("link", { name: /Kofi Buyer/ }).click();
  await expect(seller.getByText("Hello, is the sofa still available?")).toBeVisible();
  await expect(seller.getByText("hasn't shared a phone number")).toBeVisible();
  await seller.getByLabel("Message").fill("Yes, it is. Come and see it.");
  await seller.getByRole("button", { name: "Send" }).click();
  await expect(seller.getByText("Yes, it is. Come and see it.")).toBeVisible();
  await expect(seller.getByText(`+233${buyerPhone.slice(1)}`)).toHaveCount(0);

  // Buyer's open chat picks up the reply by polling (no reload).
  await buyer.goto(buyer.url());
  await expect(buyer.getByText("Yes, it is. Come and see it.")).toBeVisible({ timeout: 15_000 });

  // Buyer shares their number after a confirm step; the seller then sees it.
  await buyer.getByRole("link", { name: "Share my phone number" }).click();
  await expect(buyer.getByText(/Share your phone number with/)).toBeVisible();
  await buyer.getByRole("button", { name: "Yes, share my number" }).click();
  await expect(buyer.getByText("You've shared your phone number in this chat.")).toBeVisible();
  await expect(seller.getByText(`+233${buyerPhone.slice(1)}`)).toBeVisible({ timeout: 15_000 });

  // Buyer marks the request fulfilled with the seller's offer; the seller can no longer offer.
  await buyer.goto(requestUrl);
  await buyer.getByLabel("Which offer?").selectOption({ index: 1 });
  await buyer.getByRole("button", { name: "Mark fulfilled" }).click();
  await expect(buyer.getByText("Fulfilled", { exact: true })).toBeVisible();
  await seller.goto(requestUrl);
  await expect(seller.getByText("Fulfilled", { exact: true })).toBeVisible();
  await expect(seller.getByRole("button", { name: /Send offer|Update offer/ })).toHaveCount(0);

  await buyerCtx.close();
  await sellerCtx.close();
});

test("a stranger gets a 404 for someone else's conversation", async ({ browser }) => {
  const buyerCtx = await browser.newContext();
  const buyer = await buyerCtx.newPage();
  await signUpBuyer(buyer);
  // The page streams inside a Suspense boundary, so the status is already 200; the not-found UI is what renders.
  await buyer.goto("/inbox/does-not-exist");
  await expect(buyer.getByText("This page could not be found")).toBeVisible();

  // A real conversation between two other users.
  const a = await db.user.create({ data: { phone: `+233${newPhone().slice(1)}`, name: "A Buyer", roles: ["BUYER"], primaryRole: "BUYER" } });
  const b = await db.user.create({ data: { phone: `+233${newPhone().slice(1)}`, name: "B Seller", roles: ["SELLER"], primaryRole: "SELLER" } });
  const listing = await db.listing.create({
    data: {
      sellerId: b.id, title: `Private ${tag()}`, description: "", pricePesewas: 1000, condition: "NEW",
      categoryId: (await db.category.findFirstOrThrow({ where: { slug: "furniture" } })).id,
      regionId: (await db.region.findFirstOrThrow({ where: { name: "Ashanti" } })).id,
    },
  });
  const convo = await db.conversation.create({ data: { buyerId: a.id, sellerId: b.id, listingId: listing.id } });
  await db.message.create({ data: { conversationId: convo.id, senderId: a.id, body: "secret words" } });
  await buyer.goto(`/inbox/${convo.id}`);
  await expect(buyer.getByText("This page could not be found")).toBeVisible();
  await expect(buyer.getByText("secret words")).toHaveCount(0);
  await buyerCtx.close();
});
