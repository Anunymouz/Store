# Plan 1 (marketplace core) — outcome, rulings and follow-ups

Built via subagent-driven development: 15 tasks, each reviewed; whole-branch final review + one fix wave (all addressed). Final state: 183 unit tests, 51 e2e tests, build and lint clean.

## Rulings made during the build
- R1: package.json `prisma.seed` = `tsx prisma/seed.ts` so `migrate reset` seeds test DB; resetDb() truncates non-reference tables only. — seed tables must exist in tests — cost if wrong: flaky seed tests.
- R2: Task 6 adds MAX_PHOTOS_REQUEST=4, MAX_PHOTOS_OFFER=4, MAX_PHOTOS_LISTING=8 to src/lib/config.ts. — plan names them "in config" — trivial.
- R3: openConversation rejects buyerId === sellerId (`Error('forbidden')`). — chatting with yourself is meaningless — low cost.
- R4: Task 12 builds the app shell: `src/components/AppShell.tsx` (desktop header ≥1024px with Post a request/Sell/Inbox/Account; `BottomNav.tsx` <1024px with amber centre Request → /requests/new). Task 13 builds home content + banner. — removes overlap; cost: Task 12 slightly larger.
- R5: e2e uses its own database `store_e2e` (E2E_DATABASE_URL); Playwright webServer runs the app with that URL and OTP_TEST_MODE=1; e2e fixtures may create rows directly via Prisma (`e2e/fixtures.ts`). — avoids collisions with vitest — cost: one more DB.
- R6: use current stable Next.js from create-next-app (≥15, App Router); record actual version here. — plan intent is App Router, not a pinned minor.
- R7 (during T1): Prisma's AI guard blocks `prisma migrate reset` without human consent. Do NOT bypass the guard or set its consent var. Test/e2e setup uses non-destructive `prisma migrate deploy` + `prisma db seed` (idempotent upserts); isolation between tests via resetDb() truncating only non-reference app tables (test fixtures). If a destructive reset is ever genuinely needed, stop and ask the user. — avoids needing consent for routine test runs — cost if wrong: stale test DB on migration drift (fix: ask user for a one-time reset).
- R8 (during T1): Prisma pinned to 6.x (keeps package.json prisma.seed + schema datasource url). Next.js 16.4.6, React 19.3, Tailwind 4.3, vitest 5.1, @playwright/test 1.65.1.
- Task 5: Ruling: dedupe check-then-insert race — deferred to Plan 3; dashboard aggregates must COUNT DISTINCT (actorKey, normalizedQuery|listingId, window) so duplicate rows can't inflate numbers — cost if wrong: a few double rows in raw table only.
- Task 10: Ruling: photo-ownership error code — `invalid_photos` stands (my dispatch said "same rule as offers", which uses a validation error, not forbidden; reviewer read the listing-ownership rule) — but the test must pin the code.
- Task 10: Ruling: upgrade Minor "NaN page/price → OFFSET NaN throws" to Important — page comes from URL query strings in T13/T14, so it's a user-triggerable 500.
- Task 14: Ruling: upgrade Minor 2 (`?error=constructor` plain-index lookup renders a function → React render error/500 on public pages) to Important; include the same fix in the T13 request page.
- Ruling: fix wave includes the 4 must-fix + selected should-fix that are real bugs or protect day-one demand data (markFulfilled >max ZodError 500; actorKey=user.id when signed in; server UA for REQUEST_CREATED + tighter bot regex; skip owner LISTING_VIEW; offer post-commit event best-effort; splash 360px overflow; README/db:migrate → migrate deploy; e2e fixtures must not fall back to dev DB; partialPrefetching comment). — these are cheap and user-facing or data-integrity — cost if wrong: slightly larger fix wave.
- Ruling: deferred to follow-up (not this wave): listing edit UI (first follow-up), cookieless-actor flag/IP hash (Plan 3 schema), Inbox badge types, My requests link for sellers, /listings banner for ≤2 results, budget range, error-convention unification, helper dedupe, searchVector drift fix, APP_URL prod requirement, SMS prod guard + per-IP OTP limit (before any deploy / Plan 2), stemming for zero-result searches. — not blocking a working Plan 1 — cost if wrong: these surface as follow-up tasks.

## Follow-ups (not yet done)

### Before any real deployment
- Production guard: never use the console SMS sender in production (it logs OTP codes); add per-IP OTP rate limiting.
- Require APP_URL in production (share links otherwise trust x-forwarded-host).
- Explicit sharp `limitInputPixels` (e.g. 40MP).

### First product follow-ups
- ~~Listing edit page (`/listings/[id]/edit` reusing ListingForm) and a confirm step on Remove.~~ Done 2026-12-23.
- "My requests" link for sellers/importers (account page + desktop header).
- Inbox badge counts only messages; offers/requests notifications cleared when their page is viewed.
- `/listings` "Can't find it? Post a request" banner when ≤2 results, with title prefill.
- Budget as a range on the request form (service already supports min/max).

### Demand-data integrity (before Plan 3 dashboard / public launch)
- Mark first-hit/cookieless actors (actorEstablished flag and/or salted daily IP hash) so they can't inflate counts.
- Dashboard "top searched" must count distinct (actorKey, normalizedQuery, day) ignoring filters; dedupe race → COUNT DISTINCT.
- Stemming/prefix matching for search so plural misses don't pollute "unmet demand".
- Make REQUEST_CREATED / REQUEST_FULFILLED post-commit recording best-effort.

### Code health
- One DomainError convention instead of ZodError / Error(code) / OfferError mix.
- Dedupe helpers/constants (FormData `str`, page sizes, DAY_MS, seller-role check, uploads dir, LocalImageStore construction).
- Remove searchVector migration drift (declare generated column so `migrate dev` stays clean).
- Per-task deferred minors (tests for boundaries, orphan images on failed submits, N+1 in listConversations, etc.) — see git history of this plan's reviews.
