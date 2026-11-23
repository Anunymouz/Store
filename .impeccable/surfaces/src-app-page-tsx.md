---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/app/requests/[id]/page.tsx","src/app/inbox/page.tsx","src/app/account/page.tsx","src/components/auth"]
---

# Needam marketplace: Signboard surfaces

Scope: every Needam screen (home, browse, listing, request, seller flows, inbox, notifications, account, auth card, errors). Visitor mode: Operate, with the home and request page also persuading a first-time buyer.

Audience and job: Ghanaian buyers on Android phones over mobile data say what they need in under a minute; local sellers between customers find matching requests and send a price; importers read demand on a laptop. Proof: real requests and listings only, no invented numbers. Constraints: binding teal and amber, logo unchanged, 360/768/1440, 44px targets, AA contrast, reduced motion, glass only on the auth card.

## Direction contract

THESIS: A buyer's request is a hand-lettered shop signboard, not a form row. The category default (grey listing grid with a "post ad" form) is refused: requests get their own lettered, framed object that sellers read at a glance.

OWN-WORLD: White ground, tinted neutrals (#F5F7F6 surface, #E3EAE8 lines), ink #0F2E2A text. Teal #0B7A6F boards with a 1.5px white-38% inner frame, white Bricolage Grotesque 800 lettering, amber-tint kind · place line. Amber #FFB020 only for the Request action and unread highlights. Bricolage 800 for headings, prices and button labels; Figtree for UI. Pill buttons and search, 14px cards, flat surfaces with one soft offset shadow where elevation means something.

STORY: A visitor sees products and a clear "say what you need" prompt, understands sellers will come to them, posts a request or browses; a seller sees requests as boards and sends a price; both chat privately and share a phone only by choice.

FIRST VIEWPORT: Home: white header (logo, Sell, Sign in, amber Post a request), the What · Where · Budget pill on its own row (one pill opening a sheet on phone), icon category tabs, the amber-tint "Can't find it? Say what you need." banner, then photo-first listing cards with 24px/21px ink prices. Request page: the teal board as the hero h1, details grid, then the offer action. Phone: bottom bar with the raised amber Request button.

FORM: Signboard marketplace (founder-chosen direction A of three mocked rows). seed: none (pinned) "A · Signboard, inspired by Ghana's hand-lettered shop boards, at Airbnb/Bolt polish" (spec §3, decided by the founder).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Memorable moment

The teal board: the request lettered on a framed sign. Hover lifts it 2px; the auth card is the only glass, over a dimmed blurred page.

## Unresolved

Real listing photography (none exists yet: the grid shows icon placeholders). Email provider and production sending domain.
