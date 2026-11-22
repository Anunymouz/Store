# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Buyers** in Ghana (later Nigeria and beyond) who know what they want but don't want to dig through listings. They post a request ("3-seater sofa, ~GH₵3,000, Kumasi") and compare offers that come to them. Mostly on Android phones over mobile data; some on laptops.
- **Local sellers** (shops, traders) who browse matching buyer requests, send offers, and post their own listings. Mostly on phones, often between customers.
- **Importers / bulk traders** (e.g. the founder's brother, who imports from China) who answer wholesale requests and, via the paid demand dashboard, study what Ghana is asking for before a buying trip. Often on a laptop for analysis.

## Product Purpose
A marketplace where buyers post what they need and sellers come to them, alongside normal Jiji-style listings. Every request is both a lead for a seller and a data point in a picture of national demand. Success: requests get answered fast, and traders trust the demand data enough to pay for it.

## Positioning
Jiji only knows what sellers have; Needam also knows what buyers want. The request is the differentiator and the demand data is the paid product.

## Operating Context
- After the splash, the app opens on the marketplace (search, categories, listings). Requesting is a prominent button, not the landing screen.
- Sign-in and create-account appear as a card over the current page (email, Google, Apple). New accounts choose a role: buyer, seller or importer.
- Buyer phone numbers are private; contact happens in in-app chat and phones are shared only by choice.
- Payments for goods happen off-platform (MoMo, cash); only subscriptions are paid on Needam.
- Works on any screen: phone first, plus tablet and laptop.

## Capabilities and Constraints
- Built (Plan 1): requests, offers (5 free per day), listings and search, chat, roles, splash, PWA.
- Later: WhatsApp/SMS alerts, Paystack subscriptions, demand dashboard, admin and verification.
- Next.js web app (installable PWA). Must stay fast on low-end Android and mobile data.
- Currency GH₵; English.

## Brand Commitments
- Name **Needam** (Pidgin "I need am"). Tagline: "Say what you need. Sellers come to you."
- Logo: four arrows pointing in to a shopping bag (`brand/`). Binding: keep the logo and its teal (#0B7A6F) and amber (#FFB020) colours through the redesign, used sparingly on a clean base. Splash animation of the arrows converging.
- Visual references named by the founder: **Airbnb** and **Bolt**: clean and premium. The current UI is rejected as "too basic".

## Evidence on Hand
- No real listings, photos, users or testimonials yet. Do not invent customers, numbers or reviews; label sample content as sample.

## Product Principles
- Saying what you need should take under a minute on a phone.
- Never expose a buyer's contact without their choice.
- Demand data must be honest: show what it's based on; never inflate.
- Familiar marketplace patterns where they help; Needam's own character in the details.

## Accessibility & Inclusion
- Readable in bright outdoor light on cheap Android screens; touch targets ≥44px; works on slow connections.
