-- NULLs are distinct in the composite unique, so enforce one conversation per
-- (buyer, seller, subject) when the other subject column is NULL.
CREATE UNIQUE INDEX "Conversation_buyer_seller_request_key"
  ON "Conversation" ("buyerId", "sellerId", "requestId") WHERE "listingId" IS NULL;
CREATE UNIQUE INDEX "Conversation_buyer_seller_listing_key"
  ON "Conversation" ("buyerId", "sellerId", "listingId") WHERE "requestId" IS NULL;
