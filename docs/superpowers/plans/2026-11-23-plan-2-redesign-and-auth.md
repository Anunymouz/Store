# Plan 2 — Redesign (Signboard) + Email/Google/Apple Sign-in Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace phone-OTP login with email+password (+ email code on sign-up/new device), Google and Apple, in a glass card over the current page, and restyle every screen in the approved "Signboard" direction.

**Architecture:** Auth stays Needam's own: the existing session/guard layer is kept; new focused services under `src/lib/auth/` (passwords, email codes, trusted devices, rate limits, account orchestration, OAuth) are unit-tested against Postgres; Arctic handles Google/Apple OAuth/OIDC. The UI gets a token-based design system (Tailwind 4 `@theme`), Bricolage Grotesque + Figtree, Lucide icons, and is rebuilt screen by screen on it; the auth card is one client dialog driven by the `?auth=` URL param so it also works from deep links.

**Tech Stack:** Next.js 16.4 (App Router), React 19, Tailwind 4, Prisma 6.19, Postgres 16, Zod, Vitest, Playwright, `arctic` (OAuth), `lucide-react` (icons), Impeccable (design checks).

**Spec:** `docs/superpowers/specs/2026-11-22-redesign-and-auth-design.md` (with `PRODUCT.md`, `brand/README.md`; mockups: https://claude.ai/artifact/YXCtFMJ6Kj4eW9NmU7srS7 row A).

## Global Constraints

- All Plan 1 behaviour, privacy and security properties are kept (buyer phone privacy, `safeNext`, role checks, rate limits, demand-signal rules). Existing unit tests keep passing unless a task explicitly replaces them.
- R7: never run destructive Prisma commands (`migrate reset`, `db push --force-reset`); migrations are **additive only**; nothing is dropped.
- Colours (binding): teal `#0B7A6F`, deep teal `#075A52`, amber `#FFB020`, ink `#0F2E2A`, muted `#4B6360`, surface `#F5F7F6`, line `#E3EAE8`, amber tint `#FFF4DC`, white ground. Logo files in `brand/` / `public/brand/`, unchanged.
- Type: **Bricolage Grotesque 800** (display: headings, prices, primary button labels) + **Figtree 400/500/600/700** (UI/body), via `next/font/google`, `display: swap`.
- Prices: Bricolage 800, **24px** on laptop cards, **21px** on phone cards, ink colour.
- Request "board": teal card, 14px radius, 6px padding, inner frame 1.5px `rgba(255,255,255,.38)` at 10px radius, white display title, amber-tint (`#FFD27A`) kind · location line.
- Search pill (from C): segments **What · Where · Budget**, round teal search button; laptop: own row under the header (max 860px); phone: one pill that opens a sheet with the three fields.
- Glass only on the auth card: white ~78% + `backdrop-filter: blur(28px) saturate(1.5)`, 24–28px radius, over a page dimmed `rgba(15,46,42,.28)` + `blur(10px)`; solid white fallback via `@supports not (backdrop-filter: blur(1px))`.
- Email code: 6 digits, hashed, **10-minute** expiry, **5** attempts, superseded codes invalidated, max **3 sends per 15 min per email**; purposes `signup`, `login`, `reset`. In non-production with `OTP_TEST_MODE=1` the code is `000000`.
- Trusted device: cookie `nd_dev` (httpOnly, sameSite lax, secure in prod), random 32 bytes, only its SHA-256 stored; valid **60 days after last use**; bound to one user.
- Passwords: min **8** chars, not in the common-password list, `crypto.scrypt` (N=16384, r=8, p=1, 64-byte key, 16-byte salt), constant-time compare.
- Messages (exact): wrong sign-in → "Email or password is wrong."; reset request → "If an account exists for that email, we sent a code."; bad/expired code → "That code didn't work. Check it or ask for a new one."
- Responsive 360 / 768 / 1440, no horizontal scroll, ≥44px targets, WCAG AA contrast, `prefers-reduced-motion` respected.
- Icons: `lucide-react` only (ISC); no emoji as icons.

## Review Focus

1. **Account enumeration** via different messages/timing for unknown email vs wrong password vs existing-email sign-up vs reset → identical outcomes; tests in Tasks 5 and 10.
2. **Someone else's trusted-device cookie** (shared laptop) letting a different user skip the code → device bound to userId; test in Task 4/5.
3. **OAuth email not verified by the provider** being linked to an existing email account → never link unless `emailVerified`; test in Task 6.
4. **Apple specifics:** name only on first sign-in, private-relay emails, `form_post` callback → handled; test in Task 6.
5. **Deep link `/login?next=…` and no-JS** still lead to a working sign-in (card over home, plain form posts) and land safely on `next` → e2e in Task 10.

---

## File Structure (new or substantially changed)

```
prisma/migrations/<ts>_email_auth/          additive migration
src/lib/auth/rate-limit.ts                  hit counting per key+window
src/lib/auth/password.ts                    hash / verify / weak check
src/lib/auth/common-passwords.ts            small bundled list (top ~1,000)
src/lib/auth/codes.ts                       email codes (generalised from otp.ts)
src/lib/auth/devices.ts                     trusted devices + cookie helpers
src/lib/auth/account.ts                     sign-up / sign-in / reset orchestration
src/lib/auth/oauth.ts                       Arctic clients + provider sign-in/linking
src/lib/email/{types,console,index}.ts      EmailSender
src/app/auth/[provider]/start/route.ts      OAuth redirect
src/app/auth/[provider]/callback/route.ts   OAuth callback (Apple: POST)
src/app/auth/actions.ts                     server actions for the card
src/components/auth/AuthDialog.tsx          glass card (client)
src/components/auth/*Step.tsx               steps: choose, role, email, code, reset
src/components/ui/*                         Button, Input, Select, Sheet, Tabs, Board, PriceTag, Icon
src/components/SearchPill.tsx               What · Where · Budget
src/components/CategoryTabs.tsx
src/app/globals.css                         tokens (@theme)
e2e/helpers/auth.ts                         signUpWithEmail / signIn helpers
```

Removed at the end of Task 7: `src/app/login/verify/*`, phone-login actions (old `/login` page becomes a thin deep-link host for the card).

---

### Task 1: Additive data-model migration

**Files:** Modify `prisma/schema.prisma`; Create `prisma/migrations/<timestamp>_email_auth/migration.sql`; Test `tests/lib/auth/schema-email.test.ts`

**Interfaces — Produces:**
- `User { email String? @unique, passwordHash String?, emailVerifiedAt DateTime?, phone String? @unique }` (phone becomes optional, still unique when present)
- `enum OAuthProvider { GOOGLE APPLE }`; `OAuthAccount { id, userId, provider, providerUserId, email?, createdAt, @@unique([provider, providerUserId]) }`
- `enum CodePurpose { signup login reset }`; `OtpCode` gains `email String?`, `purpose CodePurpose?`, `payload Json?` (pending sign-up data), `phone String?` (optional), index `(email, purpose, createdAt)`
- `TrustedDevice { id, userId, tokenHash @unique, lastUsedAt, createdAt }`
- `RateLimitHit { id, key, createdAt, @@index([key, createdAt]) }`

- [ ] **Step 1:** Failing test: create a user with only `email`; create one with `phone` null twice (no unique clash); duplicate `email` → P2002; `OAuthAccount` duplicate (provider, providerUserId) → P2002; `TrustedDevice.tokenHash` unique.
- [ ] **Step 2:** Run `pnpm test tests/lib/auth/schema-email.test.ts` → FAIL.
- [ ] **Step 3:** Edit schema; `pnpm exec prisma migrate dev --create-only --name email_auth` on store_dev; remove spurious lines per implementer rules (searchVector DROP DEFAULT, any partial-index drops); confirm SQL is only ADD/ALTER…DROP NOT NULL/CREATE; `migrate deploy`; `prisma generate`. Add `email` to `REFERENCE_TABLES`? No — users are app data.
- [ ] **Step 4:** Run the test and full `pnpm test` → PASS (Plan 1 tests still pass).
- [ ] **Step 5:** Commit `feat: additive schema for email, OAuth and trusted devices`.

### Task 2: Rate limits, passwords, EmailSender

**Files:** Create `src/lib/auth/rate-limit.ts`, `src/lib/auth/password.ts`, `src/lib/auth/common-passwords.ts`, `src/lib/email/types.ts`, `src/lib/email/console.ts`, `src/lib/email/index.ts`; Tests `tests/lib/auth/rate-limit.test.ts`, `tests/lib/auth/password.test.ts`

**Interfaces — Produces:**
- `hit(key: string, limit: number, windowMs: number, now?): Promise<{ ok: boolean; remaining: number }>` — records a hit only when `ok`; atomic per key via `pg_advisory_xact_lock(hashtext(key))`.
- `hashPassword(plain: string): Promise<string>` → `"scrypt$<saltB64>$<hashB64>"`; `verifyPassword(plain, stored): Promise<boolean>`; `passwordProblem(plain: string): 'too_short' | 'too_common' | null`.
- `interface EmailSender { send(msg: { to: string; subject: string; text: string }): Promise<void> }`; `ConsoleEmailSender` (keeps last 50 in `sent`, logs to console only outside production); `getEmailSender()` throws in production when no real sender is configured (`Error('email_sender_not_configured')`).

- [ ] **Step 1:** Failing tests: `hit` allows 3 then refuses the 4th within window, allows again after window; 10 concurrent hits with limit 5 → exactly 5 ok. `hashPassword` output differs for same input (salt); verify true/false; `passwordProblem('1234567')==='too_short'`, `('password')==='too_common'`, `('kumasi-sofa-22')===null`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Commit `feat: rate limiter, password hashing and email sender`.

### Task 3: Email codes

**Files:** Create `src/lib/auth/codes.ts`; Test `tests/lib/auth/codes.test.ts`. Leave `otp.ts` in place until Task 7.

**Interfaces — Consumes:** `hit` (Task 2), `EmailSender` (Task 2). **Produces:**
- `normalizeEmail(raw: string): string | null` (trim, lowercase, basic RFC shape check via Zod `.email()`).
- `sendEmailCode(email: string, purpose: CodePurpose, mailer: EmailSender, opts?: { ip?: string; subjectOverride?: string; textOverride?: string }, now?): Promise<{ ok: true } | { ok: false; reason: 'rate_limited' | 'invalid_email' }>` — limits: 3 per email per 15 min (`code:<email>`), 10 per IP per 15 min (`code-ip:<ip>`). Email text: `Your Needam code is 123456. It expires in 10 minutes.` subject `Your Needam code`.
- `verifyEmailCode(email, purpose, code, now?): Promise<{ ok: true } | { ok: false; reason: 'invalid' | 'expired' | 'too_many_attempts' }>` — same atomic-attempt and supersede rules as Plan 1 `otp.ts` (reuse its logic by extracting a shared helper, not copy-paste).

- [ ] **Step 1:** Failing tests: send → mailer received code to normalized email; `OTP_TEST_MODE` gives `000000` (and never in production); verify ok once, second use fails; expired at +10m01s; 5 wrong → 6th `too_many_attempts` even with right code (incl. 10 concurrent wrong); A then B, verify B, A fails; 4th send in 15 min → `rate_limited`; codes for `signup` don't verify `login`.
- [ ] **Step 2–4:** FAIL → implement (shared helper extracted from `otp.ts`, both use it) → PASS; Plan 1 `otp` tests still pass.
- [ ] **Step 5:** Commit `feat: email verification codes`.

### Task 4: Trusted devices

**Files:** Create `src/lib/auth/devices.ts`; Test `tests/lib/auth/devices.test.ts`

**Interfaces — Produces:**
- `trustDevice(userId: string, now?): Promise<string>` (returns raw token; stores hash).
- `isTrustedDevice(userId: string, rawToken: string | undefined, now?): Promise<boolean>` — true only if the token belongs to **this userId** and `lastUsedAt > now − 60 days`; touches `lastUsedAt` when true.
- `untrustAllDevices(userId: string): Promise<void>`.
- Cookie helpers: `readDeviceCookie(): Promise<string | undefined>`, `setDeviceCookie(token)`, constant `DEVICE_COOKIE = 'nd_dev'`, max-age 60 days.

- [ ] **Step 1:** Failing tests: trusted for owner; **false for a different user with the same token**; false at +61 days without use; using at +30 days extends to +90; `untrustAllDevices` clears.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat: trusted devices`.

### Task 5: Account service (sign-up, sign-in, reset, sign-out-everywhere)

**Files:** Create `src/lib/auth/account.ts`; Test `tests/lib/auth/account.test.ts`

**Interfaces — Consumes:** Tasks 2–4, `createSession` (Plan 1), `completeOnboarding`-style role write. **Produces** (all take `ctx: { ip?: string; deviceToken?: string; mailer?: EmailSender }`, `now?`):
- `startEmailSignUp({ email, password, role }, ctx)` → `{ status: 'code_sent' } | { status: 'error'; field: 'email' | 'password' | 'role'; code: 'invalid_email' | 'too_short' | 'too_common' | 'rate_limited' }`. If the email already has an account: send the "already have an account" email (subject `Sign in to Needam`, text `Someone tried to create a Needam account with this email. You already have one — sign in instead. If this wasn't you, ignore this email.`), record nothing else, and still return `{ status: 'code_sent' }`. Otherwise store a pending sign-up (email, passwordHash, role) and send a `signup` code.
- `completeEmailSignUp({ email, code, name }, ctx)` → `{ status: 'signed_in'; userId; sessionToken; deviceToken } | { status: 'error'; code: 'invalid_code' | 'invalid_name' }` — creates user (`emailVerifiedAt`, `roles: ['BUYER', role]`, `primaryRole: role`), session, trusted device. The pending sign-up (`passwordHash`, `role`) lives in the `signup` code row's `payload`.
- `emailSignIn({ email, password }, ctx)` → `{ status: 'signed_in'; userId; sessionToken } | { status: 'code_required' } | { status: 'error'; code: 'wrong_credentials' | 'rate_limited' }` — 5 password attempts per email per 15 min and 20 per IP; unknown email still runs a dummy `verifyPassword` (timing). Code required when `!isTrustedDevice(userId, ctx.deviceToken)`.
- `completeSignInCode({ email, code }, ctx)` → `signed_in` (+ `deviceToken`) or `{ status: 'error'; code: 'invalid_code' }`.
- `startPasswordReset({ email }, ctx)` → always `{ status: 'code_sent' }`; `completePasswordReset({ email, code, newPassword }, ctx)` → `signed_in` or error (`invalid_code` | `too_short` | `too_common`); destroys other sessions.
- `signOutEverywhere(userId)` → deletes all sessions + `untrustAllDevices`.

- [ ] **Step 1:** Failing tests: full sign-up (code `000000`), user has role + `emailVerifiedAt`; sign-up with existing email returns `code_sent`, sends the "already have an account" mail, any code fails `invalid_code`, existing user unchanged; sign-in trusted device → `signed_in` with no code; untrusted → `code_required` then `signed_in`; **another user's device token → `code_required`**; wrong password and unknown email return the identical `{status:'error',code:'wrong_credentials'}`; 6th attempt → `rate_limited`; reset for unknown email → `code_sent` with zero mails sent; reset ends other sessions; sign-out-everywhere clears sessions and devices; weak passwords rejected.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat: email account sign-up, sign-in and reset`.

### Task 6: Google and Apple sign-in

**Files:** Create `src/lib/auth/oauth.ts`, `src/app/auth/[provider]/start/route.ts`, `src/app/auth/[provider]/callback/route.ts`; Test `tests/lib/auth/oauth.test.ts`; add `arctic` dependency; `.env.example` gains `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` (commented).

**Interfaces — Produces:**
- `providerEnabled(p: 'google' | 'apple'): boolean` (env present).
- `signInWithProvider(profile: { provider: 'GOOGLE' | 'APPLE'; providerUserId: string; email: string | null; emailVerified: boolean; name: string | null }, ctx, now?)` → `{ status: 'signed_in'; userId; sessionToken; needsRole: boolean }`. Rules: existing `OAuthAccount` → that user. Else if `email && emailVerified` and a user has that email → link + sign in. Else create user (email if verified, name, **no role**, `needsRole: true`). Never link on unverified email. Apple private-relay emails are just emails.
- Start route: generates `state` (+ PKCE verifier for Google, nonce for Apple) in short-lived httpOnly cookies, stores safe `next`, redirects. Callback (Google GET, **Apple POST form_post**): validate state, exchange code via Arctic, decode ID token claims (`sub`, `email`, `email_verified`, Apple `user` JSON only first time for name), call `signInWithProvider`, set session cookie, redirect to `next` or to the role step (`?auth=role&next=…`). Disabled provider → 404.

- [ ] **Step 1:** Failing tests for `signInWithProvider` only (routes are thin): new user created without role; second sign-in same sub → same user; verified email matches existing email account → linked; **unverified email matching → new separate user, not linked**; Apple second sign-in with `name: null` keeps stored name.
- [ ] **Step 2–4:** FAIL → implement → PASS; `pnpm build` passes with no provider env.
- [ ] **Step 5:** Commit `feat: Google and Apple sign-in`.

### Task 7: Retire phone login; guards, phone-on-share, account page

**Files:** Modify `src/lib/auth/guards.ts`, `src/app/inbox/actions.ts` + `src/app/inbox/[id]/page.tsx`, `src/app/account/page.tsx`; Tests `tests/lib/auth/guards.test.ts` (extend), `tests/app/share-phone.test.ts`. (Its e2e coverage, the `e2e/helpers/auth.ts` helper and the migration of every e2e spec to email sign-in happen in Task 10, once the card exists.)

**Interfaces — Produces:**
- `requireUser(next?)` now redirects to `<current path>?auth=signin&next=<safe next>` (on the page itself, so the card opens there); `/login?next=` stays valid and renders the card over home.
- `requireRole(...)`: signed in without `primaryRole` → `?auth=role&next=`.
- Share phone: `shareContactAction` — if `user.phone` is null, render a phone field (validated by `normalizeGhanaPhone`, saved, then shared); one form, works without JS.
- Account page: email, name, roles, phone or "Add phone number (optional)", **Sign out everywhere** (POST → `signOutEverywhere` → home).

- [ ] **Step 1:** Failing unit tests: guard redirect URLs (`?auth=signin&next=`, `?auth=role&next=`, unsafe `next` dropped); share-phone action with no saved phone rejects a bad number, saves a valid one as `+233…`, then sets `buyerContactSharedAt`/`sellerContactSharedAt`.
- [ ] **Step 2–4:** FAIL → implement → PASS (`pnpm test`; e2e is expected to fail on login until Task 10).
- [ ] **Step 5:** Commit `feat: email-first guards, phone on share, account page`.

### Task 8: Design-system foundation

**Files:** Modify `src/app/globals.css`, `src/app/layout.tsx`; Create `src/components/ui/{Button,Input,Select,Tabs,Sheet,Board,PriceTag}.tsx`; Modify `src/components/{RequestTile,ListingTile,Logo}.tsx` to use them; add `lucide-react`; Test `tests/app/ui.test.tsx` (react-dom/server render)

**Interfaces — Produces:** tokens `--color-teal`, `--color-teal-deep`, `--color-amber`, `--color-ink`, `--color-muted`, `--color-surface`, `--color-line`, `--color-amber-tint`, `--font-display`, `--font-body`, radii `--radius-card: 14px`, `--radius-pill: 9999px`; utility class `.font-display`. Components: `Button({ variant: 'primary' | 'amber' | 'ink' | 'ghost' | 'outline', size?: 'md' | 'lg', ... })` (min-height 44px), `Input`, `Select`, `Tabs`, `Sheet` (bottom sheet on phone, dialog on laptop), `Board({ kind, where, title, budget, offers, href })`, `PriceTag({ pesewas, size: 'card' | 'phone' | 'page' })` → 24 / 21 / 36px Bricolage 800.

- [ ] **Step 1:** Failing tests: `PriceTag` renders formatted GH₵ with the size class; `Board` renders title and never any phone/buyer fields; `Button` has min-height 44px class.
- [ ] **Step 2–4:** FAIL → implement → PASS; Impeccable detector (`.claude/skills/impeccable/scripts/impeccable detect --json --changed`) clean or findings fixed.
- [ ] **Step 5:** Commit `feat: Signboard design tokens and core components`.

### Task 9: App shell, search pill, category tabs

**Files:** Modify `src/components/{AppShell,AuthLinks,BottomNav}.tsx`, `src/lib/browse-params.ts`; Create `src/components/SearchPill.tsx`, `src/components/CategoryTabs.tsx`; Tests `tests/app/browse-params.test.ts` (extend), `e2e/shell.spec.ts`

**Interfaces — Produces:** `SearchPill` GET form to `/` with `q`, `region` (Where: region slug or empty = All Ghana) and `max` (Budget: cedis, parsed by existing `parseCedisToPesewas` rules); phone: pill button opens `Sheet` with the three fields. Header ≥1024px: logo · Sell · Sign in/Account · amber "Post a request"; search on its own row (max 860px) — matches mockup A. `CategoryTabs` with Lucide icons, active underline, horizontally scrollable on phone inside its own container.

- [ ] **Step 1:** Failing tests: `parseBrowseParams` accepts `region` slug from Where and `max` from Budget; e2e at 390/768/1440: search pill present, phone sheet opens and submits to `/?q=sofa&region=ashanti`, no horizontal scroll, bottom bar hidden ≥1024.
- [ ] **Step 2–4:** FAIL → implement → PASS + detector. **Step 5:** Commit `feat: new app shell and What-Where-Budget search`.

### Task 9b: Footer and info pages

**Files:** Create `src/components/Footer.tsx`, `src/lib/social.ts`, `src/app/{about,how-it-works,help,privacy,terms}/page.tsx`; Modify `src/components/AppShell.tsx`, `.env.example` (commented `SOCIAL_INSTAGRAM_URL`, `SOCIAL_TIKTOK_URL`, `SOCIAL_X_URL`, `SOCIAL_FACEBOOK_URL`, `SOCIAL_WHATSAPP_URL`); Tests `tests/app/social.test.ts`, `e2e/footer.spec.ts`

**Interfaces — Produces:** `socialLinks(env = process.env): { name: 'Instagram' | 'TikTok' | 'X' | 'Facebook' | 'WhatsApp'; href: string }[]` — only entries with a valid `https://` URL. Footer per spec §3.2 (ink ground; columns Needam / Legal / Follow us; "© 2026 Needam · Made in Ghana"); above the bottom bar on phone.

- [ ] **Step 1:** Failing tests: `socialLinks` returns only configured https URLs (ignores empty and `javascript:`); e2e: footer visible on `/`, `/listings`, a request page; links to `/about`, `/privacy`, `/terms` return 200 and show their headings; Privacy and Terms show "Draft — to be reviewed by a lawyer before launch"; no social icons render when none configured; no horizontal scroll at 360/768/1440; footer not hidden behind the bottom bar at 390.
- [ ] **Step 2–4:** FAIL → implement (page copy from spec §3.2 facts only) → PASS + detector.
- [ ] **Step 5:** Commit `feat: footer and info pages`.

### Task 10: The glass auth card

**Files:** Create `src/components/auth/AuthDialog.tsx` and steps (`ChooseStep`, `RoleStep`, `EmailStep`, `CodeStep`, `ResetStep`), `src/app/auth/actions.ts`; Modify `src/app/layout.tsx` (mount dialog), `src/app/login/page.tsx` (deep-link host); Tests `e2e/auth.spec.ts` (rewrite), `tests/app/auth-actions.test.ts`

**Interfaces — Consumes:** Task 5 and 6 services, Task 4 cookie helpers, `safeNext`. **Produces:** URL contract `?auth=signin|signup|code|role|reset` + `&next=`; the dialog reads it, renders over the current page, closes by removing the param. Server actions: `signUpAction`, `verifySignUpAction`, `signInAction`, `verifySignInAction`, `chooseRoleAction`, `startResetAction`, `completeResetAction` — each sets cookies, returns the next step or redirects to `safeNext(next)`. Google/Apple buttons link to `/auth/<p>/start?next=`; disabled (with "Coming soon") when `!providerEnabled`.

Card per spec §4.2 and mockups: tabs Sign in | Create account; role tiles (I want to buy / I sell / I import in bulk); Continue with Google / Apple; "or with email"; code step "Check your email" with 6 inputs (single `autocomplete="one-time-code"` input visually split), name field on sign-up, "Resend code" with 60s timer; Esc/close; focus trap; works without JS (forms post, server re-renders the step).

- [ ] **Step 0:** Create `e2e/helpers/auth.ts`: `signUp(page, { role: 'BUYER' | 'SELLER' | 'IMPORTER', email? })` and `signIn(page, email, password)` driving the card with code `000000`; switch every existing e2e spec from phone login to these helpers; add `e2e/account.spec.ts` (share phone with no saved phone asks for it then shares; sign out everywhere logs out a second browser context).
- [ ] **Step 1:** Failing e2e at 390 and 1440: sign up as seller from the home page → stays on home (card closes) → coverage step; sign in on a fresh context → code required; second sign-in same context → no code; `/requests/new` while signed out opens the card on that page and after sign-in shows the form; `/login?next=//evil.com` lands same-origin; wrong password and unknown email show the identical message; Esc closes; with JavaScript disabled (`javaScriptEnabled: false`) email sign-up works end to end.
- [ ] **Step 2–4:** FAIL → implement → PASS; then the whole e2e suite (all specs on the new helper) → PASS.
- [ ] **Step 5:** Remove phone-login pages/actions and `otp.ts` callers left behind (keep the shared code helper). Commit `feat: glass sign-in card with email, Google and Apple`.

### Task 11: Restyle home, browse and listing pages

**Files:** Modify `src/app/page.tsx`, `src/app/listings/page.tsx`, `src/app/listings/[id]/page.tsx`, `src/app/listings/filter-*.tsx`, `src/components/{RequestBanner,ListingTile}.tsx`; Test `e2e/home.spec.ts` (extend buyer-request/seller specs' selectors as needed)

Visibility rule (spec §3.1): the "What buyers need" rail and phone boards render **only when the viewer is signed in with role SELLER or IMPORTER**; signed-out visitors and buyers get a full-width 5-column grid (laptop) with the amber "Can't find it? Say what you need." panel as a banner above it. `/requests/[id]` stays public. Seller/importer layout per mockup A: laptop = 4-column listing grid ("Fresh near you", prices 24px) + 340px "What buyers need" rail of Boards + amber-tint "Can't find it? Say what you need." panel; phone = single column, 2-up listing grid (prices 21px), boards stacked under the grid. Listing page: large photo gallery, price at 36px, seller card (name only), "Chat with seller" teal button, sold state.

- [ ] **Step 1:** Failing e2e: signed out and as a buyer, home shows **no** Board and a 5-column grid at 1440 plus the banner; as a seller and as an importer, home shows ≥1 Board; a shared `/requests/<id>` link opens signed out. Listing prices styled with the display font (`getComputedStyle(...).fontFamily` contains `Bricolage`), banner present; no-scroll at 360/768/1440; listing page price visible and chat button works.
- [ ] **Step 2–4:** FAIL → implement → PASS + detector. **Step 5:** Commit `feat: Signboard home, browse and listing pages`.

### Task 12: Restyle request and seller flows

**Files:** `src/app/requests/new/*`, `src/app/requests/[id]/*`, `src/app/me/requests/*`, `src/app/seller/{feed,coverage,start,listings}/*`, `src/app/listings/new/*`, `src/components/{CoverageForm,PhotoInput,SellerNav}.tsx`; Tests: existing e2e specs updated for new markup.

Request form as a focused single column (title, retail/wholesale segmented control, quantity, budget, region/town, condition, needed-by, photos) with a sticky primary button on phone; request page with the Board as its hero (title, kind · location, budget) and offers as cards with price at 24px; seller feed as Boards with "Offers left today" chip; coverage as category/region chip pickers.

- [ ] **Step 1:** Update e2e selectors first (they fail on new markup) → **Step 2:** FAIL → **Step 3:** restyle → **Step 4:** full e2e PASS + detector → **Step 5:** Commit `feat: Signboard request and seller flows`.

### Task 13: Restyle inbox, notifications, account, errors; finish

**Files:** `src/app/inbox/*`, `src/app/notifications/*`, `src/app/account/*`, `src/app/error.tsx`, `src/app/global-error.tsx`, `src/components/Splash.tsx` (fit check only); Create `DESIGN.md`, `.impeccable/design.json` (via Impeccable documenter), surface brief with direction contract; Tests: e2e suite.

- [ ] **Step 1:** Restyle the remaining screens; inbox list with avatars (initials), conversation bubbles (mine teal, theirs surface), phone-share prompt per Task 7.
- [ ] **Step 2:** Run `.claude/skills/impeccable/scripts/impeccable detect --json --changed`; fix mechanical findings.
- [ ] **Step 3:** Capture `desktop.png` / `mobile.png` of home, request page, auth card into `.impeccable/review/`; run the Impeccable finish review (per `.claude/skills/impeccable/reference/new-work.md` §7) and act on its disposition.
- [ ] **Step 4:** Full `pnpm test`, full e2e, `pnpm build`, `pnpm lint` → all green.
- [ ] **Step 5:** Commit `feat: Signboard inbox/account/errors; DESIGN.md`.

---

## Spec coverage

| Spec | Task |
|---|---|
| §3 visual direction, tokens, prices, boards, search, motion | 8, 9, 11–13 |
| §4.1 entry points, deep links | 7, 10 |
| §4.2 card, create account, sign in, reset | 5, 10 |
| §4.3 codes, trusted device 60d, scrypt, enumeration, rate limits, linking | 2–6 |
| §4.4 data | 1 (+ `OtpCode.payload Json?`) |
| §4.5 phone on share | 7 |
| §4.6 EmailSender, Arctic, disabled-without-keys | 2, 6, 10 |
| §3.2 footer and info pages | 9b |
| §6 all screens | 9–13 |
| §7 constraints (responsive, a11y, perf, R7, Impeccable) | Global + 13 |
| §8 calls (continue action, no Save, phone-less, role step, existing email, sign-out-everywhere, Lucide) | 5, 7, 8, 10 |
