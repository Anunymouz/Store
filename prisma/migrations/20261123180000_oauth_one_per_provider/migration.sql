-- One account per provider per user: a concurrent double link becomes a unique violation (P2002).
-- CreateIndex
CREATE UNIQUE INDEX "OAuthAccount_userId_provider_key" ON "OAuthAccount"("userId", "provider");
