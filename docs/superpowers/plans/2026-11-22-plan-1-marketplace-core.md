# Plan 1 — Marketplace Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A working mobile-first web marketplace where buyers post requests and get offers, sellers post listings and answer requests (with a free daily cap), everyone chats in-app, and every demand signal is recorded from day one.

**Architecture:** One Next.js (App Router) app. Business logic lives in plain TypeScript service modules under `src/lib/<domain>/`, each taking explicit inputs (and an optional `now: Date`) so they are unit-testable against a real Postgres. Pages and server actions in `src/app/` are thin wrappers over those services. External services (SMS, image storage) sit behind small interfaces with local/dev implementations; real providers come in Plan 2.

**Tech Stack:** Node 22, Next.js 15 (App Router, TypeScript strict), PostgreSQL 16, Prisma ORM, Zod, Tailwind CSS, Vitest (unit/integration), Playwright (e2e), pnpm.

**Spec:** `docs/superpowers/specs/2026-11-22-demand-marketplace-design.md`

**This is Plan 1 of 4.** Later plans: (2) WhatsApp/SMS alerts + Paystack subscriptions, (3) demand dashboard, (4) admin, Ghana Card review, reports/blocking. Plan 1 must leave clean seams for them: `SmsSender`, `Notification` rows, `PlanGrant`/`getEntitlements`, `DemandEvent`.

## Global Constraints

- Brand: name **Needam**; colours, type and logo files in `brand/` (teal `#0B7A6F`, amber `#FFB020`, mint white `#ECF6F4`, Space Grotesk). Use `brand/` assets; don't redraw the logo.
- Money is stored as **integer pesewas** (`Int`); displayed as `GH₵` with 2 decimals dropped when whole (`GH₵3,000`).
- Phone numbers stored in E.164: `+233` followed by 9 digits.
- Time: Ghana is UTC+0 with no DST; "per day" means the **UTC calendar day**.
- A buyer's phone number never appears on a request page, in its metadata, in any API response, or to a seller, unless the buyer reveals it in a conversation.
- UI language English. **Responsive on every screen**, designed phone-first at **360px** and checked at 768px (tablet) and 1280–1440px (laptop/desktop). Below 1024px: bottom navigation bar with the amber centre **Request** button. At 1024px and up: no bottom bar; the top header holds logo, wide search, an amber **Post a request** button, Sell, Inbox, Account. The home page at desktop is 3 columns (categories sidebar · listings grid auto-filling 190px+ cards · "What buyers need" requests panel) inside a 1280px max-width container; at tablet the panels stack. Reference mockups: phone and desktop artboards on https://claude.ai/artifact/X8gDjk5xRDDbCf9M38HE7P. No horizontal scrolling at any width.
- Free daily offer cap: `FREE_DAILY_OFFER_CAP = 5` (in `src/lib/config.ts`, tunable). Subscribers: unlimited.
- Request lifetime: `REQUEST_TTL_DAYS = 30`, renewable.
- Regions: Ghana's 16 regions — Greater Accra, Ashanti, Central, Eastern, Western, Western North, Volta, Oti, Northern, Savannah, North East, Upper East, Upper West, Bono, Bono East, Ahafo.
- Roles: `BUYER`, `SELLER`, `IMPORTER`; one account may hold several; `IMPORTER` is self-declared.
- Every service function that depends on time takes `now: Date = new Date()` as its last parameter.

## Review Focus

1. **Buyer contact leaking** through a public request page's HTML, Open Graph tags, or offer/feed views → test in Task 13 that rendered HTML never contains the buyer's phone.
2. **Request past `expiresAt` but still `status = OPEN`** receiving offers or appearing in feeds → tests in Task 9 and Task 8.
3. **One person inflating demand** by repeating a search or refreshing a listing → dedupe test in Task 5.
4. **Region/kind mismatches in matching** (retail request in another region; importer in another region for wholesale; seller who covers category but not bulk) → tests in Task 8.
5. **Bad request input** (budget min > max, quantity 0, negative or absurd numbers, title of whitespace) → validation tests in Task 7.

---

## File Structure

```
prisma/schema.prisma            data model
prisma/seed.ts                  categories, regions, towns
src/lib/config.ts               tunable constants
src/lib/db.ts                   Prisma client singleton
src/lib/phone.ts                Ghana phone normalisation
src/lib/money.ts                pesewas parse/format
src/lib/sms/                    SmsSender interface + console impl
src/lib/auth/otp.ts             OTP issue/verify
src/lib/auth/session.ts         session tokens + current user
src/lib/users/onboarding.ts     roles, profile, coverage
src/lib/entitlements.ts         PlanGrant → what a user may do
src/lib/demand/record.ts        DemandEvent recording + dedupe
src/lib/images/                 ImageStore interface + local impl
src/lib/categories/suggest.ts   title → category suggestion
src/lib/requests/service.ts     requests lifecycle + public view
src/lib/matching/match.ts       who is alerted for a request
src/lib/offers/service.ts       offers + daily cap
src/lib/listings/service.ts     listings + search
src/lib/chat/service.ts         conversations, messages, contact reveal
src/app/...                     pages + server actions (Tasks 12–15)
tests/helpers/db.ts             reset DB, factories
tests/**                        mirrors src/lib
e2e/core-loop.spec.ts           Playwright end-to-end
```

---

### Task 1: Project scaffold and test infrastructure

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `tailwind` config, `vitest.config.ts`, `playwright.config.ts`, `.env.example`, `.gitignore`, `scripts/dev-db.sh`, `src/lib/db.ts`, `src/lib/config.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `tests/helpers/db.ts`, `tests/smoke.test.ts`, `README.md`

**Interfaces:**
- Produces: `prisma` (`PrismaClient` singleton) from `src/lib/db.ts`; `resetDb(): Promise<void>` (truncates all tables except seed reference tables, then re-seeds if empty) from `tests/helpers/db.ts`; `config` constants `FREE_DAILY_OFFER_CAP`, `REQUEST_TTL_DAYS`, `OTP_TTL_MINUTES = 5`, `OTP_MAX_ATTEMPTS = 5`, `OTP_MAX_REQUESTS_PER_15_MIN = 3`, `SESSION_TTL_DAYS = 30`, `DEMAND_DEDUPE_HOURS = 24`.

- [ ] **Step 1:** `pnpm create next-app` (TypeScript, App Router, Tailwind, `src/` dir, ESLint), add `prisma @prisma/client zod vitest @playwright/test tsx`. Scripts: `dev`, `build`, `test` (`vitest run`), `test:e2e` (`playwright test --trace off`), `db:migrate`, `db:seed`.
- [ ] **Step 2:** `scripts/dev-db.sh` starts local Postgres (`pg_ctlcluster 16 main start`, or `docker run postgres:16` if no cluster) and creates databases `store_dev` and `store_test`. `.env.example` has `DATABASE_URL`, `TEST_DATABASE_URL`, `APP_URL`, `OTP_TEST_MODE`. `.gitignore` includes `.env`, `uploads/`.
- [ ] **Step 3:** Vitest config: `globalSetup` runs `prisma migrate reset --force --skip-generate` against `TEST_DATABASE_URL`; tests run sequentially (`fileParallelism: false`) because they share one DB.
- [ ] **Step 4:** Write `tests/smoke.test.ts`: `expect(await prisma.$queryRaw\`SELECT 1 as ok\`).toEqual([{ ok: 1 }])`. Run `pnpm test` → PASS.
- [ ] **Step 5:** README: how to start DB, migrate, seed, run dev and tests. Commit `chore: scaffold Next.js app with Prisma and test setup`.

---

### Task 2: Data model and seed data

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/seed.ts`, `tests/seed.test.ts`

**Interfaces:**
- Produces (Prisma models; enum values exact):
  - `User { id, phone @unique, name?, primaryRole Role?, roles Role[], createdAt }`
  - `enum Role { BUYER SELLER IMPORTER }`
  - `OtpCode { id, phone, codeHash, expiresAt, attempts Int @default(0), consumedAt?, createdAt }`
  - `Session { id, tokenHash @unique, userId, expiresAt, createdAt }`
  - `Category { id, slug @unique, name, keywords String[], parentId?, sortOrder }`
  - `Region { id, slug @unique, name }`, `Town { id, name, regionId }`
  - `SellerCoverage { userId, categoryId, regionId? , bulk Boolean }` — a row per (user, category, region); `regionId = null` means "all regions"; `bulk = true` means the user accepts wholesale requests in that category.
  - `Image { id, ownerId, path, mime, bytes, createdAt }`
  - `Request { id, buyerId, title, description?, categoryId, kind RequestKind, quantity Int, budgetMinPesewas Int?, budgetMaxPesewas Int?, regionId, townId?, condition Condition, neededBy NeededBy, status RequestStatus, expiresAt, fulfilledOfferId?, fulfilledPricePesewas Int?, createdAt, photos Image[] }`
  - `enum RequestKind { RETAIL WHOLESALE }`, `enum Condition { NEW USED ANY }`, `enum NeededBy { ASAP THIS_WEEK THIS_MONTH FLEXIBLE }`, `enum RequestStatus { OPEN FULFILLED EXPIRED CLOSED }`
  - `Offer { id, requestId, sellerId, pricePesewas Int, note, availability String, createdAt, updatedAt, photos Image[] }` with `@@unique([requestId, sellerId])`
  - `Listing { id, sellerId, title, description, categoryId, pricePesewas Int, condition Condition (NEW|USED only enforced in service), regionId, townId?, status ListingStatus, createdAt, photos Image[] }` with a generated `tsvector` column + GIN index (raw SQL in migration) over title + description.
  - `enum ListingStatus { ACTIVE SOLD REMOVED }`
  - `Conversation { id, buyerId, sellerId, requestId?, listingId?, buyerContactSharedAt?, sellerContactSharedAt?, createdAt }` with unique on (buyerId, sellerId, requestId, listingId)
  - `Message { id, conversationId, senderId, body, createdAt }`
  - `Notification { id, userId, type String, payload Json, readAt?, createdAt }`
  - `PlanGrant { id, userId, plan Plan, source GrantSource, startsAt, endsAt, createdAt }`, `enum Plan { SELLER IMPORTER }`, `enum GrantSource { COMPLIMENTARY PAID }`
  - `DemandEvent { id, type DemandEventType, actorKey, categoryId?, regionId?, query?, normalizedQuery?, resultCount Int?, requestId?, listingId?, kind RequestKind?, quantity Int?, pricePesewas Int?, createdAt }` with indexes on `(type, createdAt)`, `(categoryId, createdAt)`, `(actorKey, type, normalizedQuery, createdAt)`
  - `enum DemandEventType { REQUEST_CREATED SEARCH LISTING_VIEW LISTING_SAVE OFFER_SENT REQUEST_FULFILLED }`

- [ ] **Step 1: Write the failing test** `tests/seed.test.ts`:
  - `expect(await prisma.region.count()).toBe(16)`
  - region names equal the 16 in Global Constraints
  - `await prisma.category.findUnique({ where: { slug: 'furniture' } })` is not null and its `keywords` include `'sofa'`
  - every region has at least one town (Greater Accra includes `Accra`, Ashanti includes `Kumasi`)
- [ ] **Step 2:** Run `pnpm test tests/seed.test.ts` → FAIL.
- [ ] **Step 3:** Write schema + migration; `prisma/seed.ts` idempotent (upserts). Top-level categories (slug: name): `vehicles`, `phones-tablets`, `electronics`, `computers-laptops`, `home-appliances`, `furniture`, `fashion`, `health-beauty`, `building-materials`, `agriculture-food`, `babies-kids`, `sports-outdoors`, `office-commercial`, `solar-power`, `other`, each with ~10 common keywords. Towns: the regional capital plus 2–4 major towns per region.
- [ ] **Step 4:** Run test → PASS.
- [ ] **Step 5:** Commit `feat: data model and Ghana categories/regions seed`.

---

### Task 3: Phone login (OTP) and sessions

**Files:**
- Create: `src/lib/phone.ts`, `src/lib/sms/types.ts`, `src/lib/sms/console.ts`, `src/lib/sms/index.ts`, `src/lib/auth/otp.ts`, `src/lib/auth/session.ts`
- Test: `tests/lib/phone.test.ts`, `tests/lib/auth/otp.test.ts`, `tests/lib/auth/session.test.ts`

**Interfaces:**
- Produces:
  - `normalizeGhanaPhone(input: string): string | null` — accepts mobile numbers with prefixes 20, 23, 24, 25, 26, 27, 28, 50, 53, 54, 55, 56, 57, 59 in forms `0244123456`, `244123456`, `233244123456`, `+233 24 412 3456`; returns `+233244123456`; otherwise `null`.
  - `interface SmsSender { send(to: string, body: string): Promise<void> }`; `class ConsoleSmsSender` (logs and keeps `sent: {to, body}[]` for tests); `getSmsSender(): SmsSender`.
  - `requestOtp(rawPhone: string, sms: SmsSender, now?): Promise<{ ok: true } | { ok: false; reason: 'invalid_phone' | 'rate_limited' }>` — 6-digit code, SHA-256 hashed at rest, SMS body `Your code is 123456. It expires in 5 minutes.`; when `OTP_TEST_MODE=1` and `NODE_ENV !== 'production'` the code is always `000000`.
  - `verifyOtp(rawPhone: string, code: string, now?): Promise<{ ok: true; userId: string; isNew: boolean } | { ok: false; reason: 'invalid' | 'expired' | 'too_many_attempts' }>` — uses the latest unconsumed code; creates the `User` on first success.
  - `createSession(userId: string, now?): Promise<string>` (returns raw token; stores hash; 30 days); `getUserBySessionToken(token: string, now?): Promise<User | null>`; `destroySession(token)`; `currentUser(): Promise<User | null>` reads cookie `sid` (httpOnly, secure in prod, sameSite lax).

- [ ] **Step 1: Write failing tests**
  - phone: each accepted form → `'+233244123456'`; `'0301234567'` (landline) → null; `'02441234'` → null; `'abc'` → null.
  - otp: `requestOtp('0244123456', sms)` → ok and `sms.sent[0].to === '+233244123456'`; verify with right code → `{ok:true, isNew:true}`; second login → `isNew:false` and same `userId`; wrong code 5 times → 6th returns `too_many_attempts` even with right code; verify at `now + 6 min` → `expired`; 4th request within 15 min → `rate_limited`; a code can't be used twice.
  - session: token from `createSession` resolves to the user; at `now + 31 days` → null; after `destroySession` → null.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement per Interfaces. Compare hashes with `crypto.timingSafeEqual`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: phone OTP login and sessions`.

---

### Task 4: Onboarding, roles, coverage, entitlements

**Files:**
- Create: `src/lib/users/onboarding.ts`, `src/lib/entitlements.ts`
- Test: `tests/lib/users/onboarding.test.ts`, `tests/lib/entitlements.test.ts`

**Interfaces:**
- Consumes: models from Task 2.
- Produces:
  - `completeOnboarding(userId: string, input: { name: string; primaryRole: Role }): Promise<User>` — name 2–60 chars trimmed; sets `roles` to include `BUYER` always plus `primaryRole`.
  - `addRole(userId: string, role: Role): Promise<User>` (idempotent).
  - `setCoverage(userId: string, input: { categoryIds: string[]; regionIds: string[] | 'ALL'; bulkCategoryIds: string[] }): Promise<void>` — replaces existing rows; requires `SELLER` or `IMPORTER` role (throws `Error('not_seller')`); `bulkCategoryIds ⊆ categoryIds`; importers default to `regionIds = 'ALL'` and every category bulk when called from onboarding UI (UI concern, not enforced here).
  - `getEntitlements(userId: string, now?): Promise<{ plan: 'NONE' | 'SELLER' | 'IMPORTER'; dailyOfferCap: number | null; instantAlerts: boolean; dashboard: 'NONE' | 'SELLER' | 'IMPORTER' }>` — active grant = `startsAt <= now < endsAt`; IMPORTER beats SELLER when both active; no grant → `{plan:'NONE', dailyOfferCap: FREE_DAILY_OFFER_CAP, instantAlerts:false, dashboard:'NONE'}`; any grant → `dailyOfferCap: null, instantAlerts: true`.
  - `grantPlan(userId: string, plan: Plan, source: GrantSource, startsAt: Date, endsAt: Date): Promise<PlanGrant>` (used by admin script now, Paystack in Plan 2).

- [ ] **Step 1: Write failing tests**: onboarding as SELLER → `roles` equals `['BUYER','SELLER']`; name `'  '` rejects; `addRole` twice keeps one entry; `setCoverage` by a pure buyer throws `not_seller`; `bulkCategoryIds` not in `categoryIds` throws; entitlements with no grant → cap 5; COMPLIMENTARY IMPORTER grant ending tomorrow → `plan:'IMPORTER', dailyOfferCap:null, dashboard:'IMPORTER'`; grant that ended yesterday → `plan:'NONE'`; SELLER + IMPORTER both active → IMPORTER.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Add `scripts/grant-plan.ts` (`pnpm tsx scripts/grant-plan.ts <phone> <SELLER|IMPORTER> <days>`) for the early-member free period. Commit `feat: onboarding, seller coverage, plan entitlements`.

---

### Task 5: Demand signal recording

**Files:**
- Create: `src/lib/demand/record.ts`
- Test: `tests/lib/demand/record.test.ts`

**Interfaces:**
- Produces:
  - `normalizeQuery(q: string): string` — lowercase, strip punctuation except digits/letters/spaces, collapse whitespace, trim. `'  HP  Laptop!! '` → `'hp laptop'`.
  - `isLikelyBot(userAgent: string | null): boolean` — true for empty UA or UA matching `/bot|crawler|spider|preview|facebookexternalhit|whatsapp/i`.
  - `recordDemandEvent(e: DemandEventInput, now?): Promise<{ recorded: boolean }>` where `DemandEventInput = { type: DemandEventType; actorKey: string; userAgent?: string | null; categoryId?: string | null; regionId?: string | null; query?: string; resultCount?: number; requestId?: string; listingId?: string; kind?: RequestKind; quantity?: number; pricePesewas?: number }`. `actorKey` = user id, or the anonymous cookie `aid` value for logged-out visitors.
  - Dedupe: `SEARCH` with the same `actorKey` + `normalizedQuery` (+ same categoryId/regionId) within `DEMAND_DEDUPE_HOURS`, and `LISTING_VIEW`/`LISTING_SAVE` with same `actorKey` + `listingId` within the window, → `{recorded:false}`. Bot UAs → `{recorded:false}`. Empty normalized query for SEARCH → not recorded. Other types always recorded.

- [ ] **Step 1: Write failing tests**: normalizeQuery example above; same search twice within 1h → second `recorded:false` and one row; same search at `now + 25h` → recorded; different actor same query → recorded; `LISTING_VIEW` repeat → deduped; UA `'WhatsApp/2.23'` → not recorded; `REQUEST_CREATED` twice → two rows.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Commit `feat: demand event recording with dedupe and bot filter`.

---

### Task 6: Image uploads

**Files:**
- Create: `src/lib/images/store.ts`, `src/lib/images/local.ts`, `src/lib/images/upload.ts`, `src/app/uploads/[...path]/route.ts`
- Test: `tests/lib/images/upload.test.ts`

**Interfaces:**
- Produces: `interface ImageStore { put(bytes: Buffer, mime: string): Promise<{ path: string }>; url(path: string): string }`; `LocalImageStore(rootDir = './uploads')`; `saveImage(ownerId: string, bytes: Buffer, mime: string, store?: ImageStore): Promise<Image>` — allows `image/jpeg`, `image/png`, `image/webp`, max 5 MB, checks magic bytes not just mime; throws `Error('bad_image_type')` / `Error('image_too_large')`; `MAX_PHOTOS_REQUEST = 4`, `MAX_PHOTOS_OFFER = 4`, `MAX_PHOTOS_LISTING = 8` in config. Route serves files from `uploads/` with correct content type.

- [ ] **Step 1:** Failing tests: tiny valid PNG saved and `Image.bytes` matches; `text/plain` → `bad_image_type`; PNG bytes sent with mime `image/jpeg` → saved with `Image.mime === 'image/png'` (detected from magic bytes); 6 MB buffer → `image_too_large`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat: image upload with local store`.

---

### Task 7: Requests service and category suggestion

**Files:**
- Create: `src/lib/money.ts`, `src/lib/categories/suggest.ts`, `src/lib/requests/schema.ts`, `src/lib/requests/service.ts`
- Test: `tests/lib/money.test.ts`, `tests/lib/categories/suggest.test.ts`, `tests/lib/requests/service.test.ts`

**Interfaces:**
- Consumes: `recordDemandEvent` (Task 5), `Image` (Task 6).
- Produces:
  - `parseCedisToPesewas(input: string): number | null` — accepts `'3000'`, `'3,000'`, `'3000.50'`, `'GH₵ 3,000'`, `'3k'` → 300000; rejects negatives/garbage. `formatPesewas(p: number): string` → `'GH₵3,000'`, `'GH₵3,000.50'`.
  - `suggestCategory(title: string): Promise<Category | null>` — highest count of keyword hits on `normalizeQuery(title)` tokens (plurals: strip trailing `s`); ties → lower `sortOrder`; none → null.
  - `createRequestSchema` (Zod): title 3–120 after trim; description ≤ 2000; categoryId; kind; quantity int 1..1_000_000; budgetMinPesewas/MaxPesewas optional ints 0..10_000_000_00, and min ≤ max when both given; regionId; townId optional and must belong to regionId; condition; neededBy; photoIds ≤ 4 owned by buyer.
  - `createRequest(buyerId: string, input: unknown, now?): Promise<Request>` — validates, `status OPEN`, `expiresAt = now + 30d`, records `REQUEST_CREATED` (with category, region, kind, quantity, pricePesewas = budgetMax ?? budgetMin), then calls `notifyMatches(request.id)` (Task 8; until Task 8 lands, call through an injected `onCreated` hook defaulting to no-op).
  - `isOpen(r: Pick<Request,'status'|'expiresAt'>, now?): boolean` — `status === 'OPEN' && expiresAt > now`.
  - `renewRequest(requestId, buyerId, now?)` — only owner; only if OPEN/EXPIRED; sets `status OPEN`, `expiresAt = now + 30d`.
  - `closeRequest(requestId, buyerId)` → `CLOSED`.
  - `markFulfilled(requestId, buyerId, input: { offerId?: string; pricePesewas?: number }, now?)` — owner only; offerId must belong to request; records `REQUEST_FULFILLED`.
  - `getPublicRequest(id: string, now?): Promise<PublicRequestView | null>` where `PublicRequestView = { id, title, description, category: {slug,name}, kind, quantity, budgetMinPesewas, budgetMaxPesewas, region: {name}, town: {name} | null, condition, neededBy, status: 'OPEN'|'FULFILLED'|'EXPIRED'|'CLOSED' (EXPIRED computed if past expiresAt), photos: {url}[], buyerFirstName: string, offerCount: number, createdAt }` — no buyer id, no phone.
  - `listMyRequests(buyerId)`.

- [ ] **Step 1: Write failing tests**
  - money cases above.
  - suggest: `'Need a 3 seater sofa'` → furniture; `'iPhone 13 pro'` → phones-tablets; `'xyz'` → null.
  - createRequest: valid input creates OPEN with `expiresAt` 30 days out and one `REQUEST_CREATED` event; quantity 0 → ZodError; min 500000 > max 300000 → ZodError; title `'   '` → ZodError; town from another region → error; 5 photos → error.
  - `getPublicRequest` result JSON (stringified) contains neither the buyer's phone nor `buyerId`; `buyerFirstName` for name `'Kwame Mensah'` is `'Kwame'`; past `expiresAt` → `status 'EXPIRED'`.
  - renew by non-owner throws `forbidden`; fulfil records event and sets `fulfilledPricePesewas`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat: buyer requests with validation, lifecycle and public view`.

---

### Task 8: Matching and in-app notifications

**Files:**
- Create: `src/lib/matching/match.ts`, `src/lib/notifications/service.ts`
- Modify: `src/lib/requests/service.ts` (default `onCreated` → `notifyMatches`)
- Test: `tests/lib/matching/match.test.ts`

**Interfaces:**
- Produces:
  - `findRecipients(request: Request): Promise<string[]>` — user ids, excluding the buyer:
    - RETAIL: users with role SELLER or IMPORTER and a coverage row for `request.categoryId` where `regionId = request.regionId` or `regionId IS NULL`.
    - WHOLESALE: users with role IMPORTER and coverage for the category (any region), **plus** users with coverage for the category with `bulk = true` and matching region or null.
  - `notifyMatches(requestId: string): Promise<number>` — creates one `Notification { type: 'NEW_REQUEST', payload: { requestId, title, regionName, kind } }` per recipient; returns count. (Plan 2 adds WhatsApp/SMS delivery off these rows.)
  - `listMatchingOpenRequests(userId: string, opts: { page: number }, now?): Promise<PublicRequestView[]>` — the seller feed: open, non-expired requests the user would be a recipient for, newest first, 20 per page, excluding the user's own.
  - `listNotifications(userId)`, `markNotificationsRead(userId, ids: string[])`.

- [ ] **Step 1: Write failing tests**: seller covering furniture in Ashanti receives an Ashanti furniture retail request but not a Greater Accra one; seller with `regionId null` receives both; WHOLESALE request: importer covering furniture in Northern receives it; seller covering furniture without bulk does not; seller with bulk + same region does; buyer never receives own request; feed excludes a request whose `expiresAt` passed while still `OPEN`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat: request matching, notifications and seller feed`.

---

### Task 9: Offers and the free daily cap

**Files:**
- Create: `src/lib/offers/service.ts`
- Test: `tests/lib/offers/service.test.ts`

**Interfaces:**
- Consumes: `getEntitlements` (Task 4), `isOpen` (Task 7), `recordDemandEvent` (Task 5).
- Produces:
  - `createOffer(sellerId: string, requestId: string, input: { pricePesewas: number; note: string; availability: string; photoIds?: string[] }, now?): Promise<Offer>` — errors as `OfferError` with `code`: `'not_seller'` (no SELLER/IMPORTER role), `'own_request'`, `'request_closed'` (`!isOpen`), `'duplicate_offer'`, `'daily_cap_reached'` (count of this seller's offers with `createdAt` in the current UTC day ≥ `dailyOfferCap`), `'invalid'` (price 1..10_000_000_00 pesewas, note 1–1000, availability 1–120, ≤ 4 photos). Creates `Notification { type: 'NEW_OFFER' }` for the buyer and records `OFFER_SENT`.
  - `updateOffer(offerId, sellerId, input)` — edits don't count against the cap; only while request open.
  - `offersSentToday(sellerId: string, now?): Promise<number>`.
  - `listOffersForRequest(requestId: string, viewerId: string): Promise<OfferView[]>` — buyer sees all; a seller sees only their own; others get `[]`. `OfferView = { id, pricePesewas, note, availability, photos: {url}[], seller: { id, name, isVerified: false }, createdAt }` (no seller phone).

- [ ] **Step 1: Write failing tests**: free seller's 6th offer on 6 different requests in one UTC day → `daily_cap_reached`; at next 00:00 UTC → allowed; seller with active grant can send 20; second offer on same request → `duplicate_offer`; offer on own request → `own_request`; offer on a request with `status OPEN` but past `expiresAt` → `request_closed`; buyer-only user → `not_seller`; buyer sees 2 offers, seller A sees 1, stranger sees 0; editing an offer doesn't consume cap.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat: seller offers with free daily cap`.

---

### Task 10: Listings and search

**Files:**
- Create: `src/lib/listings/service.ts`
- Test: `tests/lib/listings/service.test.ts`

**Interfaces:**
- Produces:
  - `createListing(sellerId, input: unknown): Promise<Listing>` — role SELLER or IMPORTER; title 3–120; description ≤ 4000; price 1..10_000_000_00 pesewas; condition NEW|USED; ≤ 8 photos.
  - `updateListing(id, sellerId, input)`, `setListingStatus(id, sellerId, status)`.
  - `searchListings(params: { q?: string; categoryId?: string; regionId?: string; minPricePesewas?: number; maxPricePesewas?: number; condition?: 'NEW' | 'USED'; page?: number }, actor: { actorKey: string; userAgent: string | null }): Promise<{ items: ListingCard[]; total: number }>` — ACTIVE only; full-text on `tsvector` with `websearch_to_tsquery('simple', q)`, ranked; else newest first; 24 per page. When `q` is non-empty, records `SEARCH` with `resultCount = total`, `categoryId`, `regionId`.
  - `getListing(id, actor)` — records `LISTING_VIEW`. `ListingCard = { id, title, pricePesewas, region: {name}, town, photoUrl | null, createdAt }`.

- [ ] **Step 1: Write failing tests**: search `'sofa'` finds `'Grey 3-seater Sofa'`; filter by region excludes other regions; price range filter; SOLD listing not returned; zero-result search still records a `SEARCH` event with `resultCount 0`; buyer-only user `createListing` throws `not_seller`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat: listings with full-text search and search signals`.

---

### Task 11: Chat and contact reveal

**Files:**
- Create: `src/lib/chat/service.ts`
- Test: `tests/lib/chat/service.test.ts`

**Interfaces:**
- Produces:
  - `openConversation(input: { buyerId: string; sellerId: string; requestId?: string; listingId?: string }): Promise<Conversation>` — exactly one of requestId/listingId; idempotent; for requestId, buyerId must own the request and sellerId must have an offer on it (chats about a request start from an offer); for listingId, sellerId is the listing owner.
  - `sendMessage(conversationId, senderId, body: string, now?): Promise<Message>` — participants only (`Error('forbidden')`); body 1–2000 after trim; creates `Notification { type: 'NEW_MESSAGE' }` for the other participant.
  - `revealMyContact(conversationId, userId, now?)` — sets the caller's `*ContactSharedAt`.
  - `getConversationView(conversationId, viewerId): Promise<{ id, other: { name: string; phone: string | null }, subject: { type: 'request' | 'listing'; id; title }, messages: { id, mine: boolean, body, createdAt }[] }>` — `other.phone` non-null only if the other side revealed.
  - `listConversations(userId)` — newest activity first, with last message preview and unread flag.

- [ ] **Step 1: Write failing tests**: non-participant send → forbidden; seller's view has `other.phone === null` until buyer calls `revealMyContact`, then `'+233…'`; opening twice returns same id; empty message rejected.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat: in-app chat with opt-in contact sharing`.

---

### Task 12: UI — login and onboarding

**Files:**
- Create: `src/app/login/page.tsx`, `src/app/login/verify/page.tsx`, `src/app/login/actions.ts`, `src/app/onboarding/page.tsx`, `src/app/onboarding/actions.ts`, `src/components/` (Button, Field, Select, Header with bottom nav for mobile), `src/middleware.ts`
- Test: `e2e/auth.spec.ts`

**Interfaces:**
- Consumes: Tasks 3, 4.
- Produces: `requireUser(): Promise<User>` (redirects to `/login?next=…`), `requireRole(role: Role)` in `src/lib/auth/guards.ts`; middleware sets anonymous `aid` cookie (random UUID, 1 year) used as `actorKey` for logged-out visitors.

Flow: phone → code → (new user) onboarding: name, "I mainly want to: Buy / Sell / Import" → sellers & importers pick categories + regions (importers default all regions, all bulk) → land on `/` (buyer) or `/seller/feed` (seller/importer).

- [ ] **Step 1:** Failing e2e (`OTP_TEST_MODE=1`): enter `0244123456`, code `000000`, onboarding as Seller with Furniture + Ashanti → lands on `/seller/feed`; logging in again skips onboarding.
- [ ] **Step 2–4:** FAIL → build pages → PASS at 360×740 viewport.
- [ ] **Step 5:** Commit `feat: login and onboarding UI`.

---

### Task 13: UI — buyer request flow

**Files:**
- Create: `src/app/page.tsx` (home), `src/app/requests/new/page.tsx`, `src/app/requests/new/actions.ts`, `src/app/requests/[id]/page.tsx`, `src/app/requests/[id]/actions.ts`, `src/app/me/requests/page.tsx`, `src/app/api/category-suggest/route.ts`
- Test: `e2e/buyer-request.spec.ts`, `tests/app/request-page.test.ts`

Home (`/`) is the **marketplace**: search bar, category chips, a "Can't find it? Post a request and sellers come to you" banner, then recent listings in a 2-column grid. The app shell (`src/components/BottomNav.tsx`, used on every page) has Home · My requests · **Request** (large amber centre button → `/requests/new`) · Inbox · Account. Search results with 0–2 hits show the same banner linking to `/requests/new?title=<query>`. Request form: title (category auto-suggested, editable), Retail / Wholesale toggle, quantity, budget (free text through `parseCedisToPesewas`), region → town, condition, needed by, up to 4 photos. Request page (`/requests/[id]`) is public with `generateMetadata` OG title/description/image for WhatsApp previews and a "Share on WhatsApp" button (`https://wa.me/?text=<title> <url>`). Owner sees offers side by side (price, note, photos, seller name) with "Chat", "Mark fulfilled", "Renew", "Close".

- [ ] **Step 1:** Failing tests: e2e asserts, at 390×844, `/` shows listings and the bottom-nav **Request** button, and tapping it opens `/requests/new`; at 1440×900 the bottom bar is hidden, the header **Post a request** button opens `/requests/new`, and `document.documentElement.scrollWidth <= window.innerWidth` (no horizontal scroll) at 360, 768 and 1440 widths; a search for `zzzz` shows the banner and its link pre-fills the title with `zzzz`. `tests/app/request-page.test.ts` fetches the rendered HTML of a request page (incl. `<meta>` tags) and asserts it contains neither the buyer's phone (in any of `0244123456`, `244123456`, `+233244123456` forms) nor the buyer's user id; e2e: buyer posts "3 seater sofa", budget "3k", Ashanti/Kumasi → request page shows `GH₵3,000` and "0 offers".
- [ ] **Step 2–4:** FAIL → build → PASS. **Step 5:** Commit `feat: buyer request UI with shareable public pages`.

---

### Task 14: UI — seller side and listings

**Files:**
- Create: `src/app/seller/feed/page.tsx`, `src/app/requests/[id]/offer-form.tsx`, `src/app/seller/listings/page.tsx`, `src/app/listings/page.tsx`, `src/app/listings/[id]/page.tsx`, `src/app/listings/new/page.tsx`, `src/app/listings/actions.ts`, `src/app/seller/coverage/page.tsx`
- Test: `e2e/seller.spec.ts`

Feed shows matching open requests (Task 8) with a badge `Offers left today: N` (hidden for subscribers). Offer form on the request page for sellers/importers: price, note, availability, photos; shows the cap error in plain words ("You've used your 5 free offers today. They reset at midnight."). Listings browse/search with filters (category, region, price, condition) in a bottom sheet on mobile; listing page with "Chat with seller". Coverage page edits categories/regions/bulk.

- [ ] **Step 1:** Failing e2e: seller (Furniture/Ashanti) sees the buyer's sofa request in feed, sends an offer; after 5 offers on 5 seeded requests, the 6th shows the cap message; seller creates a listing "Grey 3-seater sofa" and a visitor finds it searching "sofa".
- [ ] **Step 2–4:** FAIL → build → PASS. **Step 5:** Commit `feat: seller feed, offer form and listings UI`.

---

### Task 15: UI — inbox, notifications, PWA, full core-loop e2e

**Files:**
- Create: `src/app/inbox/page.tsx`, `src/app/inbox/[id]/page.tsx`, `src/app/inbox/actions.ts`, `src/app/notifications/page.tsx`, `src/app/manifest.ts`, `public/icons/*`, `e2e/core-loop.spec.ts`

Inbox lists conversations; conversation page polls for new messages every 5 s (realtime is out of scope); "Share my phone number" button calls `revealMyContact` with a confirm; header shows unread notification count. `manifest.ts`: name `"Needam"`, `display: 'standalone'`, `theme_color: '#0B7A6F'`, `background_color: '#0B7A6F'`, 192/512 PNG icons (plus maskable) exported from `brand/needam-app-icon.svg`. **Splash screen** `src/components/Splash.tsx`, per `brand/README.md` § Splash screen: arrows → bag pop → wordmark → tagline typed, ~4 s, then fades to home; always-visible Skip; full version only on first visit (localStorage flag `nd_seen_splash`, wrapped in try/catch) or when `display-mode: standalone`; respects `prefers-reduced-motion`; rendered as an overlay so the page loads underneath; plays on all screen sizes (full-window, centred, mark scaled ~1.5× at ≥1024px; Esc/Enter skip on desktop).

- [ ] **Step 1:** Failing e2e `core-loop.spec.ts` with two browser contexts: buyer posts request → seller sees it in feed and offers → buyer sees offer, opens chat, sends message → seller replies → seller sees no phone → buyer shares number → seller sees `+233244123456` → buyer marks fulfilled → request page shows "Fulfilled" and the seller can no longer offer. Also assert `/manifest.webmanifest` returns `display: "standalone"` and `name: "Needam"`; first visit shows the splash at both 390×844 and 1440×900 and Skip (and Esc at desktop) dismisses it; a second visit does not show the full splash; with `reducedMotion: 'reduce'` the splash has no running animations.
- [ ] **Step 2–4:** FAIL → build → PASS. Run full `pnpm test && pnpm test:e2e` → all green.
- [ ] **Step 5:** Commit `feat: inbox, notifications, PWA manifest and core-loop e2e`.

---

## Spec coverage (Plan 1)

| Spec section | Task |
|---|---|
| 3 roles, multi-role, self-declared importer | 4, 12 |
| 3.1/3.2 plans & complimentary period (data + entitlements + grant script) | 4 |
| 4.1 posting a request | 7, 13 |
| 4.2 routing/matching, 4.2.1 public pages | 8, 13 |
| 4.3 offers, chat, fulfil/expire, daily cap | 7, 9, 11, 13–15 |
| 4.4 listings + search | 10, 14 |
| 5.1 demand signals (requests, searches incl. zero-result, views, offers, fulfilment) | 5, 7, 9, 10 |
| 6 phone verification | 3 |
| 7 categories, 16 regions, coverage | 2, 4 |
| 9 mobile-first PWA, Next.js, Postgres | 1, 15 |

**Deferred to later plans:** WhatsApp/SMS alert delivery + daily digest and Paystack billing (Plan 2); dashboard 5.2–5.4 (Plan 3); ratings, report/block, Ghana Card review, admin panel, category editing (Plan 4).
