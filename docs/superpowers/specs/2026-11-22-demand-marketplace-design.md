# Demand Marketplace — Design (v1)

*Working name: none yet. "The platform" below.*
*Date: 2026-11-22. Status: draft for approval.*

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
- Turning into "just another Jiji clone" where requests are a buried side feature. Requests are the front door.

## 3. Users and roles

At signup a user picks a **primary role**; one account can add other roles later
(a seller also buys; an importer may also sell locally).

| Role | Can do | Pays |
|---|---|---|
| **Buyer** | Browse/search listings; post requests (retail or wholesale); receive offers; chat; rate sellers. | Free |
| **Seller** (local) | Everything a buyer can; post listings; see matching **retail** requests (and wholesale requests if they opt in to bulk); send offers (capped per day when free). Dashboard locked until subscribed. | Free; subscription unlocks dashboard + higher/unlimited daily offer cap |
| **Importer** | Everything a seller can; sees **wholesale/bulk** requests; full demand dashboard. | Subscription required |

## 4. Core flows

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
- Matched sellers get an alert (WhatsApp or SMS, plus in-app). Alert frequency
  controls (instant / digest) so sellers aren't spammed.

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
Sellers and importers subscribe (monthly; plan names/prices TBD by founder)
via Paystack (MoMo + card). Subscription unlocks the dashboard and raises the
offer cap. Importer and seller plans may be priced differently.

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
- Optional **Ghana Card** verification → "Verified" badge. Paid subscribers
  (who contact buyers) should be verified — exact enforcement is builder/founder call.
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

## 10. Launch plan
- First sellers/importers: the founder's brother and his trader friends.
- Launch narrowly in the categories they actually deal in, so every request gets answered; grow buyers via WhatsApp sharing of requests and listings.
- Expand categories and recruit sellers by category as demand data shows where gaps are.

## 11. Later (explicitly out of v1)
Escrow; importer pre-orders/reservations ("50 people want X — reserve yours");
native apps; paid boosts; deeper analytics (forecasting); expansion beyond Ghana.

## 12. Open items for the founder
- Platform name and brand.
- Subscription prices and plan tiers.
- Exact free daily offer cap.
