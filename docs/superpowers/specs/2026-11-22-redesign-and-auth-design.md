# Needam — Visual redesign + new sign-in (design)

*Date: 2026-11-22. Status: ready for founder approval.*
*Builds on: `docs/superpowers/specs/2026-11-22-demand-marketplace-design.md` (product spec) and Plan 1 (built).*
*Product brief: `PRODUCT.md`. Mockups: https://claude.ai/artifact/YXCtFMJ6Kj4eW9NmU7srS7 (row A).*

## 1. Why

The founder rejected the Plan 1 UI as "too basic". Needam should look **clean and premium, like Airbnb and Bolt**, while keeping its own Ghanaian character and its teal + amber logo. Separately, login by phone number is replaced: people sign in with **email (password + one-time code), Google or Apple**, in a **frosted-glass card over the page they are on**, not a separate page.

## 2. Goals, non-goals, anti-goals

**Goals**
- Every existing screen restyled in the chosen direction (A · Signboard with C's search bar), on phone, tablet and laptop.
- New auth: email + password, 6-digit email code on sign-up and on new devices, Continue with Google, Continue with Apple. Sign-in/create-account opens as a glass card over the current page.
- Role choice (buy / sell / import) during account creation; Google/Apple users choose right after their first sign-in.
- Phone number no longer collected at sign-up; asked only when a user first taps "Share my phone number" in chat.

**Non-goals (this round)**
- New features beyond what Plan 1 built (dashboard, alerts, payments stay in later plans).
- Real email delivery provider, real Google/Apple credentials: built behind interfaces with a dev implementation; real keys added before launch.
- Native apps.

**Anti-goals**
- A pretty skin over the old layout ("polish on the discarded look"). The redesign replaces the look.
- Generic AI-looking UI (gradient text, glass as decoration, identical icon cards). Glass is used **only** for the auth card, because the founder asked for it.
- Losing any Plan 1 privacy or security property (buyer phone privacy, safe redirects, rate limits, role checks).
- Sign-in friction for returning users on a trusted device.

## 3. Visual direction (decided by the founder)

**A · Signboard**, inspired by Ghana's hand-lettered shop boards, at Airbnb/Bolt polish:
- **Ground:** white; quiet tinted neutrals (`#F5F7F6` surfaces, `#E3EAE8` lines). Ink `#0F2E2A`, muted `#4B6360`.
- **Brand (binding):** teal `#0B7A6F` (primary actions, request boards), amber `#FFB020` (the Request / Post a request action, highlights). Logo unchanged (`brand/`).
- **Type:** Bricolage Grotesque 800 for display — headings, **prices**, buttons' labels; Figtree for UI/body. Self-hosted via `next/font/google`.
- **Signature move:** buyer requests shown as **teal "boards"**: teal card with a thin inset pinstripe frame (1.5px, white 38%), white lettered title, amber kind/location line. Used for request tiles everywhere (home rail, seller feed, my requests).
- **Prices stand out:** Bricolage 800, 24px on cards (laptop), 21px on phone, ink colour.
- **Search (from C):** big rounded pill split into **What · Where · Budget** with a round teal search button; on laptop it sits on its own row under the header; on phone it collapses to one pill that opens a sheet with the three fields.
- **Cards:** 14–16px radius, photo-first listing cards (4:3), soft offset shadows only where elevation means something.
- **Category row:** icon + label tabs with an underline on the active one.
- **Motion:** splash unchanged; auth card fades/scales in over a blurred page; hover lifts on cards (2px). Respect reduced motion.

Mockups (canvas row A): laptop home, create-account card, email-code card.

### 3.1 Who sees "What buyers need" (founder decision)
- The home page's **"What buyers need"** rail (request boards) is shown **only to signed-in sellers and importers** (users whose roles include SELLER or IMPORTER).
- Signed-out visitors and buyers see only products plus the "Post a request" prompts: on laptop the listing grid widens to 5 columns and the amber "Can't find it? Say what you need." panel becomes a banner above the grid; on phone the boards are omitted. (Updated 24 December 2026, founder-approved: on arrival the banner is replaced by the "Say what you need" sign above the grid; after a search or filter the banner follows the results.)
- A request's own page (`/requests/[id]`) stays public, because buyers share it on WhatsApp to reach sellers.

### 3.2 Footer (founder request)
Every page gets a footer (ink `#0F2E2A` ground, white/mint text, logo in white):
- **Needam:** About us · How it works · Sell on Needam · Help & contact
- **Legal:** Privacy policy · Terms and conditions
- **Follow us:** Instagram, TikTok, X, Facebook, WhatsApp icons — each shown only when its URL is configured (`SOCIAL_*` env / config), so no dead links before accounts exist.
- Bottom line: "© 2026 Needam · Made in Ghana".
- New pages `/about`, `/how-it-works`, `/help`, `/privacy`, `/terms`. Privacy and Terms ship as **plain-language drafts based on what Needam actually does** (data collected: name, email, optional phone, requests, listings, chats, demand signals; no selling personal data), each marked "Draft — to be reviewed by a lawyer before launch". About/How it works use real product facts only; no invented numbers or testimonials.
- Phone: footer sits above the bottom navigation bar (extra bottom padding); columns stack.

## 4. Sign-in and accounts

### 4.1 Entry points
- "Sign in" in the header / Account tab, and any action that needs an account (Post a request, Sell, Offer, Chat), opens the **auth card** over the current page. After success the user stays where they were and the original action continues.
- Deep links still work: `/login?next=…` renders the same card over the home page (for shared links and no-JS).

### 4.2 The auth card (glass)
Frosted card (`backdrop-filter` blur + saturate, white ~78%, 24–28px radius) over a blurred, dimmed page. Tabs: **Sign in | Create account**. Close button; Esc closes on laptop; focus is trapped; it's a real dialog.

**Create account**
1. "What brings you to Needam?" → **I want to buy / I sell / I import in bulk** (required).
2. Continue with Google, Continue with Apple, or email + create password (min 8 chars).
3. Email path → **email-code step**: 6-digit code sent to the email, plus "Your name". Verify → account created, role saved, device trusted, signed in.
4. Sellers/importers then go to coverage setup (existing `/seller/coverage`), shown as the next card step or page.

**Sign in**
- Email + password → if this device is **not trusted**, email-code step → signed in and device trusted. On a trusted device, no code.
- Continue with Google / Apple → signed in. First time (new account): role step.
- "Forgot password?" → email code → set new password (signs out other sessions).

### 4.3 Rules
- **Code required:** on email sign-up and on email sign-in from a device not trusted in the last **60 days**. Not required for Google/Apple.
- **Trusted device:** after a successful code, set a long-lived, httpOnly, random device cookie; store only its hash with userId + lastUsedAt. Expires 60 days after last use. Signing out does not untrust; "Sign out everywhere" (account page) clears sessions and devices.
- **Codes:** reuse Plan 1's code machinery (6 digits, hashed, 10-minute expiry, 5 attempts, superseded codes invalidated, max 3 sends per 15 min per email), now keyed by email + purpose (`signup`, `login`, `reset`).
- **Passwords:** hashed with Node's `crypto.scrypt` (salted); constant-time compare. No password rules beyond 8+ chars; check against a small common-password list.
- **No account enumeration:** sign-in failures say "Email or password is wrong"; reset always says "If an account exists, we sent a code".
- **Rate limits:** per email and per IP on password attempts and code sends.
- **Linking:** a Google/Apple sign-in whose verified email matches an existing email account links to it (provider verified the email).
- **Role:** stored as today (`primaryRole`, `roles`). "Start selling" flow for buyers stays.

### 4.4 Data changes
- `User.phone` becomes **optional** (not unique-required); `User.email` (unique, lowercased), `passwordHash?`, `emailVerifiedAt?`.
- New `OAuthAccount {provider: GOOGLE|APPLE, providerUserId, userId}` unique on (provider, providerUserId).
- New `TrustedDevice {id, userId, tokenHash unique, lastUsedAt, createdAt}`.
- `OtpCode` gains `email` and `purpose`; phone-keyed codes are retired.
- Existing dev/test data: migration keeps users; Plan 1 accounts are test accounts only (no real users yet), so phone-only users without email simply can't sign in until they add an email — acceptable pre-launch.

### 4.5 Phone number
- Removed from sign-up and from the account requirements.
- In chat, "Share my phone number": if the user has no phone saved, ask for it (Ghana format validated with existing `normalizeGhanaPhone`), save, then share. Optionally verify later (not this round).

### 4.6 External services (behind interfaces, dev stand-ins)
- `EmailSender` (dev: console + in-memory, like `ConsoleSmsSender`; prod: a provider such as Resend, added before launch).
- Google and Apple via the **Arctic** library (OAuth 2 / OpenID Connect). Env: `GOOGLE_CLIENT_ID/SECRET`, `APPLE_CLIENT_ID/TEAM_ID/KEY_ID/PRIVATE_KEY`. Without keys, the buttons render disabled with "Coming soon" in dev; e2e covers email flows and mocks the provider callback at the service level.

## 5. Approaches considered (how auth is built)

| Approach | Trade-off | Decision |
|---|---|---|
| **Extend Needam's own auth + Arctic for Google/Apple** | Reuses tested sessions/codes/guards; full control of device trust and role step; Arctic handles the risky OAuth/OIDC parts. More code we own. | **Chosen (builder's call; founder handed over the how)** |
| Better Auth library | Batteries included (password, OTP, social, devices); but replaces users/sessions tables and Plan 1 guards; larger migration, less control over the custom role step. | Rejected |
| Auth.js (NextAuth) | Popular; credentials + email-code + device trust is awkward and discouraged in it; sessions model differs. | Rejected |

## 6. Screens in scope (all restyled)
Splash (unchanged visuals, check fit with new world) · App shell (header with C-style search row; phone bottom bar with amber Request) · Home · Listings browse/search (+ filters sheet) · Listing page · Post listing / My listings · Request form · Request page (public) · My requests · Seller feed · Offer form · Coverage · Start selling · Inbox + conversation (+ phone prompt) · Notifications · Account (+ sign out everywhere) · Auth card (sign in, create account, code, role step, forgot password) · Error pages.

## 7. Constraints
- Keep all Plan 1 behavior, tests and privacy/security properties; update tests where login changes (e2e logins move from phone OTP to email + test code).
- Phone-first, responsive (360 / 768 / 1440), no horizontal scroll, 44px targets, WCAG AA contrast, reduced motion.
- Performance on low-end Android: fonts subset and `display: swap`; `backdrop-filter` only on the auth card, with a solid fallback where unsupported.
- R7 still applies: no destructive Prisma commands.
- Impeccable: direction contract recorded in a surface brief; DESIGN.md written at finish; detector run on changed UI; finish review.

## 8. Calls made by Claude (founder to check)
- **"Continue the action" after sign-in:** email sign-in happens inside the card, so the page and any half-filled form stay intact and the action continues. Google/Apple redirect away and back to the **same page**; simple actions (open chat, start selling) re-trigger from the return URL; form pages (post request, offer, listing) bring the user back to the form (drafts of text fields kept in the browser's session storage where cheap).
- **No "Save" feature** this round (none exists yet); dropped from the entry-point list.
- **Phone-less accounts are normal.** Account page shows "Add phone number (optional)". The migration is additive only: old phone columns/codes stay unused, nothing is dropped (R7).
- **Role step for Google/Apple:** if closed, the user stays signed in without a role; the role card reappears on the next action that needs one (posting, selling, offering). Browsing never asks.
- **Sign-up with an email that already exists:** show the same code screen (no enumeration) and email the owner "You already have a Needam account — sign in instead"; any code entered fails with the generic message.
- **Sign out everywhere:** ends every session and untrusts every device, including the current one, then returns home.
- **Icons:** one consistent open-source set (Lucide, ISC licence), inline SVG.

## 9. Left to the builder
- Exact component breakdown, the dialog implementation (intercepting routes vs client dialog), animation details, the phone search sheet layout, common-password list source, provider mocking approach in tests.

## 10. Open for the founder
- Email provider choice and sending domain (before launch).
- Google Cloud and Apple Developer accounts (before launch; Apple ~US$99/yr).
