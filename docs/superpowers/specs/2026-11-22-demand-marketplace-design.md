# Needam — Design (v1)

*Name: Needam (brand in `brand/`).*
*Date: 2026-11-22. Status: ready for founder approval.*

## 1. What this is, and why

A Ghanaian online marketplace in the spirit of Jiji (jiji.com.gh), with one
fundamental difference: **buyers post what they need, and sellers come to them.**

Sellers can still post listings and buyers can still browse and search, as on
Jiji. The new thing is the **request**: a buyer says "I need a 3-seater sofa,
around GH₵3,000, in Kumasi", the request lands in a category, and sellers who
serve that category and area are alerted and send offers.

Two motivations drive it (the founder's own reasons):

1. **Buyers don't want to search.** Many people know exactly what they want but
   don't have time to dig through listings. They want to say it once.
2. **Sellers and importers want to know demand before they buy stock.** The
   founder's brother imports goods from China and sells in Ghana. Before a trip
   he wants to know what people actually need, so he buys goods that already
   have buyers. Aggregated requests (plus other demand signals) give that.

So every request does two jobs: in the short term it's a **lead** for a seller;
in the long term it's a **data point** in a picture of what Ghana wants. That
picture — the **demand dashboard** — is the paid product, and it must be
**rich, solid, genuine and correct**, because people pay for it.

## 2. Goals, non-goals, anti-goals

**Goals (v1)**
- Buyers can post requests (retail or wholesale/bulk) in under a minute on a phone.
- Matching sellers/importers learn about a new request within minutes (WhatsApp/SMS + in-app).
- Sellers can post product listings; buyers can search and browse them.
- Buyers receive offers, compare them, chat in-app, and choose whom to share contact details with.
- A rich, trustworthy demand dashboard available by paid subscription.
- Subscriptions payable by MoMo or card.

**Non-goals (v1)** — deliberately later
- Escrow / taking payment for goods (v1 is connect-only; buyer and seller pay each other directly).
- Pre-orders / reservations for importer shipments.
- Native mobile apps (v1 is a mobile-first web app, installable as a PWA).
- Paid boosts / promoted listings.
- Markets outside Ghana.

**Anti-goals** — would make this a failure even if it "works"
- **Inflated or misleading analytics.** Never present thin data as a strong trend. Every metric shows its sample size.
- **Buyers flooded with calls/spam.** Buyer phone numbers are never exposed unless the buyer chooses to share.
- **Requests posted into silence.** Launch narrowly so requests get answered.
- Turning into "just another Jiji clone" where requests are a buried side feature. The home page is the marketplace, but the **Request** button is visible on every screen and is the most prominent action (section 4.0).

## 3. Users and roles

At signup a user picks a **primary role**; one account can add other roles later
(a seller also buys; an importer may also sell locally).

| Role | Can do | Pays |
|---|---|---|
| **Buyer** | Browse/search listings; post requests (retail or wholesale); receive offers; chat; rate sellers. | Free |
| **Seller** (local) | Everything a buyer can; post listings; alerted to matching **retail** requests (and wholesale requests if they opt in to bulk); send offers (capped per day when free). | Free to join. **Seller plan** unlocks the seller dashboard, instant alerts, higher/unlimited offer cap |
| **Importer** | Everything a seller can; alerted to **wholesale/bulk** requests; send offers (same free daily cap). | Free to join. **Importer plan** unlocks the full dashboard, instant alerts, higher/unlimited offer cap |

"Importer" is a self-declared role in v1 (no verification gate). Importers can
join and answer wholesale requests **without paying**, so wholesale buyers are
never posting into silence; the subscription is for the dashboard and perks.

### 3.1 Subscription plans
| | Seller plan (cheaper) | Importer plan |
|---|---|---|
| Dashboard scope | Only the categories and regions the seller serves | All categories and regions |
| Data | Retail demand | Retail **and** wholesale demand |
| Export (Excel/CSV) | No | Yes |
| Demand alerts ("notify me when X passes N") | No | Yes |
| Alerts for new requests | Instant | Instant |
| Daily offer cap | Higher/unlimited | Higher/unlimited |

Prices are the founder's to set.

### 3.2 Early-member free period
At launch the dashboard is **free for early members** (the founder's brother,
his trader circle, and early sign-ups) for the first **2–3 months** while data
builds up. Charging starts after that. The system needs a way to grant
complimentary plan access per account with an end date.

## 4. Core flows

### 4.0 Home and navigation
- After the splash screen, the app opens on the **marketplace**: search bar, category chips, and listings for sale (Jiji-style browsing).
- **Requesting is a button, not the landing screen.** A large amber **Request** button sits in the centre of the bottom navigation bar on every screen (bottom bar: Home · My requests · **Request** · Inbox · Account). Tapping it opens the request form.
- A banner on home and **every search with no or few results** says "Can't find it? Post a request and sellers come to you", which opens the request form with the search text pre-filled as the title.

### 4.1 Posting a request (buyer)
Fields: what they need (title + optional description), category (suggested from
the title, buyer confirms), **Retail** or **Wholesale/Bulk**, quantity, budget
(optional, single value or range, GHS), region + town, condition (new/used/any),
optional photos (reference images), how soon they need it.
Buyer's phone number is never shown on the request.

### 4.2 Routing / matching
- Retail requests → sellers who serve that category **and** that region.
- Wholesale/Bulk requests → importers who serve that category, plus sellers who
  opted in to bulk for that category. Region matching is looser for wholesale
  (importers are often national) — builder's call on exact rule.
- Matching decides **who gets alerted**, not who may respond: any logged-in
  seller or importer can send an offer on any open request.
- **Alerts are tiered to control messaging cost:** free sellers/importers get
  in-app alerts plus **one WhatsApp (or SMS fallback) digest per day**;
  subscribers get **instant** WhatsApp/SMS alerts. Sellers can lower frequency.

### 4.2.1 Request visibility
Each request has a **public page** (shareable on WhatsApp, indexable by search
engines) showing the item, details, photos, quantity, budget, and **town/region
only**. The buyer's name is shown at most as a first name; phone/WhatsApp is never
shown. Buyers can mark a request private (visible only to logged-in sellers/importers) — builder's call whether v1 needs that toggle.

### 4.3 Offers and contact
1. A seller sends an **offer**: price, photos, short note, availability.
2. Buyer sees offers side by side on the request.
3. Buyer chats in-app with sellers they like, and may choose to reveal phone/WhatsApp.
4. Buyer marks the request **fulfilled** (optionally noting which offer / at what price), or it **expires** after a set period (builder's call, ~30 days, renewable).
5. After fulfilment, buyer can rate the seller.

Free sellers have a **daily offer cap** (exact number is a tunable setting; start ~5/day). Subscribers get a higher or unlimited cap.

### 4.4 Listings (seller)
Jiji-style listings: title, category, price, condition, photos, description,
region/town. Buyers search/filter by category, region, price, condition.
Buyers contact sellers through the same in-app chat.

### 4.5 Subscriptions
Sellers and importers subscribe monthly to the Seller plan or Importer plan
(section 3.1) via Paystack (MoMo + card). Prices TBD by founder. Admins can grant
complimentary access with an end date (section 3.2).

## 5. The demand dashboard (paid, v1 — rich)

### 5.1 Demand signals collected
Not just requests — far more data than requests alone:
- Requests (with category, retail/wholesale, quantity, budget, region, urgency, outcome)
- **Searches**, especially searches that return **zero results**
- Listing views and saves
- Offers per request; time to first offer; fulfilled vs unmet; fulfilled price where given

Search signals must be **de-duplicated and bot-filtered** so one person searching
20 times isn't 20 units of demand.

### 5.2 What subscribers see
- **Top demanded items** by category and region, over 7 / 30 / 90 days
- **Trending**: fastest-rising requests and searches vs the previous period
- **Unmet demand**: requests with no offers, searches with no results — the "go import this" list
- **Price insight**: buyer budgets vs seller listing prices, per item type
- **Retail vs wholesale split**, with typical quantities for bulk
- **Regional breakdown / map** of where demand is concentrated
- **Seasonality**, once enough history exists
- **Demand alerts**: "notify me when demand for X passes N"
- **Export** to Excel/CSV

### 5.3 Integrity rules (non-negotiable)
- Every number shows **what it's based on** ("based on 14 requests, 230 searches").
- Low-sample results are visibly marked as low confidence, never hidden behind a confident chart.
- Spam, duplicate and test requests are excluded from analytics.
- Buyers' personal data never appears in the dashboard; only aggregates.

### 5.4 Item grouping
Analytics need "the same thing" grouped together ("HP laptop", "hp laptops",
"HP EliteBook 840") within a category. v1 approach is the builder's call
(normalised keywords + category, possibly a curated item-type list per category);
it must be good enough that top-demand lists are meaningful.

## 6. Trust and safety
- Phone number verification (OTP) for every account.
- Optional **Ghana Card** verification → "Verified" badge. v1 is **manual**: the
  user uploads a photo of the card (and a selfie), an admin reviews it in the
  admin panel. ID images stored securely with restricted access and deleted or
  minimised after review. Not required to subscribe or to send offers in v1.
  Automated (NIA/identity-provider) checks later.
- Ratings after fulfilment; report and block on offers, chats and listings.
- Admin tools: review reports, remove content, suspend accounts.

## 7. Categories and location
- Jiji-style category tree (Electronics, Phones & Tablets, Furniture, Home
  Appliances, Vehicles, Fashion, Building Materials, Agriculture, etc.) —
  admin-editable.
- Ghana's 16 regions, with towns/areas beneath.
- Sellers choose which categories and regions they serve; that drives matching.

## 8. Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| **A. Mobile-first web app** (installable PWA) | Shows up on Google; request links share into WhatsApp and open instantly; dashboard works well on laptop; one codebase, fastest launch. Weaker push notifications (covered by WhatsApp/SMS). | **Chosen** |
| B. Native Android/iOS app first | Strong push, Play Store presence; but download barrier for buyers, invisible to Google, cramped dashboard, slower releases. | Later, once traction exists |
| C. Web + app from one codebase (React Native/Expo) | Both from day one; but weaker web side and more complexity than v1 needs. | Rejected |
| No-code (Bubble, Sharetribe) | Fast start, but can't deliver the rich analytics; lock-in. | Rejected |

Also decided:
- **Free offers with a daily cap; paid dashboard** (over paid-per-offer), so buyers get answers early and the data grows.
- **Connect-only payments** for goods in v1; **escrow later**.

## 9. Technical decisions
Decided in conversation:
- Mobile-first web app, installable as PWA.
- Next.js with TypeScript; PostgreSQL database.
- Paystack for subscriptions (MoMo + card).
- WhatsApp + SMS (Ghanaian SMS provider) for alerts, plus in-app notifications.
- Currency GHS; English UI.

Left to the builder:
- Hosting, ORM, auth library, image storage/CDN, specific SMS provider, WhatsApp Business API provider.
- Analytics implementation (e.g. Postgres aggregates/materialised views first; separate warehouse later if needed).
- Search implementation (Postgres full-text first is fine).
- Exact item-grouping method (5.4), request expiry, alert batching.
- Admin panel shape.

## 10. Launch plan and build order
- **Build order:** the request/offer/listing side ships first, and **every demand
  signal is logged from day one** (section 5.1). The full dashboard follows
  within v1; because early members get it free (3.2), it can land shortly after
  marketplace launch without breaking a promise to paying customers. Billing
  must be live before the free period ends.
- First sellers/importers: the founder's brother and his trader friends.
- Launch narrowly in the categories they actually deal in, so every request gets answered; grow buyers via WhatsApp sharing of requests and listings.
- Expand categories and recruit sellers by category as demand data shows where gaps are.

## 11. Later (explicitly out of v1)
Escrow; importer pre-orders/reservations ("50 people want X — reserve yours");
native apps; paid boosts; deeper analytics (forecasting); expansion beyond Ghana.

## 12. Open items for the founder
- Platform name and brand.
- Subscription prices for the Seller and Importer plans.
- Exact free daily offer cap.
- Target launch date.

## 13. Calls made by Claude (founder to check)
- Requests have public, shareable pages (town-level location, no contact details).
- Any seller/importer may offer on any request; matching only controls alerts.
- Free accounts: in-app alerts + one WhatsApp/SMS digest per day; subscribers: instant.
- Ghana Card verification is manual and optional in v1.
- "Importer" is self-declared in v1.
- Requests side ships first with full signal logging; dashboard follows within v1.
