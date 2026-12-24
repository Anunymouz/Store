---
name: Needam
description: Say what you need. Sellers come to you.
colors:
  teal: "#0B7A6F"
  teal-deep: "#075A52"
  amber: "#FFB020"
  amber-tint: "#FFF4DC"
  ink: "#0F2E2A"
  muted: "#4B6360"
  surface: "#F5F7F6"
  line: "#E3EAE8"
  white: "#FFFFFF"
  board-kind: "#FFEFCC"
  board-sub: "#E4F2EF"
  field: "#7B918D"
  danger: "#B42318"
typography:
  display:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "44px"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "38px"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "21px"
    fontWeight: 800
    lineHeight: 1.12
    letterSpacing: "-0.02em"
  price:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  body:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 700
    lineHeight: 1.4
rounded:
  frame: "10px"
  field: "12px"
  card: "14px"
  bubble: "18px"
  sheet: "20px"
  auth: "28px"
  pill: "9999px"
spacing:
  gutter-phone: "16px"
  gutter-tablet: "32px"
  gutter-laptop: "80px"
  board-pad: "6px"
  stack: "20px"
  section: "32px"
components:
  button-primary:
    backgroundColor: "{colors.teal}"
    textColor: "{colors.white}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.teal-deep}"
  button-amber:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-outline:
    backgroundColor: "{colors.white}"
    textColor: "{colors.teal}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.white}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  board:
    backgroundColor: "{colors.teal}"
    textColor: "{colors.white}"
    rounded: "{rounded.card}"
    padding: "{spacing.board-pad}"
  input:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "0 12px"
    height: "44px"
  chip:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "44px"
  chip-selected:
    backgroundColor: "{colors.teal}"
    textColor: "{colors.white}"
  bubble-mine:
    backgroundColor: "{colors.teal}"
    textColor: "{colors.white}"
    rounded: "{rounded.bubble}"
    padding: "10px 14px"
  bubble-theirs:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.bubble}"
    padding: "10px 14px"
  notice-alert:
    backgroundColor: "{colors.amber-tint}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "12px"
  notice-status:
    backgroundColor: "{colors.board-sub}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "12px"
---

# Design System: Needam

## Overview

**Creative North Star: "The Signboard"**

Needam borrows from the hand-lettered shop boards on every Ghanaian street: a request is not a form row but a sign, lettered in heavy display type on a teal board with a thin painted frame. Everything around the sign stays quiet and clean, at the polish of Airbnb and Bolt, so the boards and the amber Request action are the only loud things on a screen.

The ground is white with cool tinted neutrals. Density is medium: phone first, generous tap targets, one column on phones that widens to grids on laptops. Display type (Bricolage Grotesque 800) carries headings, prices and button labels; Figtree carries everything people read and operate. Depth is mostly flat; shadows appear only where something floats (the search pill, the raised Request button, a lifted board, the auth card).

The auth card is the system's one piece of glass. Everywhere else surfaces are solid.

**Key Characteristics:**
- Teal boards with a 1.5px white inner frame for every buyer request.
- Bricolage 800 ink prices, 24px on laptop cards and 21px on phone cards.
- Amber reserved for the Request action, unread marks and warnings.
- Pill-shaped buttons, chips and search; 14px cards; 12px fields.
- Glass only on the auth card.

## Colors

A white, cool-neutral ground with two binding brand colours used sparingly: teal for action and boards, amber for the one thing to do next.

### Primary
- **Signboard Teal** (teal): primary buttons, request boards, links, focus rings, my chat bubbles, selected chips.
- **Deep Teal** (teal-deep): hover and pressed state of teal surfaces.

### Secondary
- **Request Amber** (amber): the Post a request / Request button, unread "New" pills and unread notification icons. Never body text on white.
- **Amber Tint** (amber-tint): home's "Say what you need" opening, the "Your sign is up" panel, the "Can't find it? Say what you need." banner, warning notices, the phone-share prompt, unread rows.

### Tertiary
- **Board Kind Gold** (board-kind): the kind · place line on a teal board (AA on teal).
- **Board Mist** (board-sub): secondary text on teal (budget, my message times), status notices, avatar circles.
- **Danger Red** (danger): destructive actions only (Sign out everywhere). Field errors use the same red family.

### Neutral
- **Ink** (ink): body text, headings, prices, the footer ground.
- **Muted Ink** (muted): secondary text, timestamps, captions (5.9:1 on white).
- **Surface** (surface): placeholders, their chat bubbles, empty states, hover rows.
- **Line** (line): dividers and card borders.
- **Field Edge** (field): input and chip boundaries (3.3:1, WCAG 1.4.11).

### Named Rules
**The One Loud Thing Rule.** Amber marks the next action or something new. If two amber elements compete on a screen, one of them is wrong. A page that shows its own amber request button marks it with `data-request-cta`, and the Request buttons in the header and bottom bar turn board mist.

**The Brand Pair Rule.** Teal and amber are binding (#0B7A6F, #FFB020) and the logo is never redrawn or recoloured.

## Typography

**Display Font:** Bricolage Grotesque 800 (with system-ui)
**Body Font:** Figtree 400/500/600/700 (with system-ui)

**Character:** A chunky, slightly quirky grotesque that reads like sign lettering, paired with a friendly, open UI sans that stays legible on cheap screens in bright light.

### Hierarchy
- **Display** (800, 30px phone / 44px laptop, 1.08): the request title on its own board, the page's h1. Home's opening line is the one larger size: 33px / 44px / 56px at 1.04.
- **Headline** (800, 30px / 38px, 1.15, -0.03em): page titles (Inbox, Account, My requests).
- **Title** (800, 20–22px): section titles, board titles on tiles (21px), the profile name.
- **Price** (800, 24px laptop cards / 21px phone cards / 36px detail page, tabular figures, ink): every GH₵ amount on a card.
- **Body** (400, 16px, 1.5): descriptions, messages, notices. Keep measure under 75ch.
- **Label** (700, 14px): field labels; 13px semibold for tab and meta text.

### Named Rules
**The Lettered Price Rule.** Prices are always Bricolage 800 in ink, never teal or amber. The cedi sign (₵, U+20B5) is in both fonts' latin-ext subset and renders in Bricolage.

**The Display-Is-Earned Rule.** Bricolage is for headings, prices and button labels. Body text, labels and inputs are Figtree.

## Layout

One shared gutter lines every page up with the header: 16px on phones, 32px from 768px, 80px from 1024px, inside a 1440px maximum. Reading pages (inbox, notifications, account, conversation) cap their column at 640–768px and sit left-aligned under the logo. Browse grids run 2 columns on phones up to 5 on laptops.

Below 1024px a fixed bottom bar (57px plus the safe-area inset, the `--bottom-nav-h` variable) holds Home, My requests, the raised amber Request button, Inbox and Account; form actions and the chat composer stick on top of it. From 1024px the bar hides and the header shows Sell, Inbox, Account and Post a request. The What · Where · Budget search sits on its own row under the header (max 860px); on phones it is one pill that opens a sheet.

Task pages (`<main data-focus>`, today the request form) drop the search row everywhere, and the bottom bar and footer on phones, and offer a close button instead.

Rhythm: 20px between blocks in a column, 32px between sections, tighter (4–12px) inside a group.

## Elevation & Depth

Flat by default, with tonal layering (white, surface, amber-tint) doing most of the work. Shadows are soft, offset and ink-tinted, and appear only where something floats or responds.

### Shadow Vocabulary
- **Pill float** (`box-shadow: 0 6px 22px rgba(15,46,42,0.10)`): the search pill.
- **Board lift** (`box-shadow: 0 8px 20px rgba(15,46,42,0.16)`): a board or card on hover, with a 2px rise.
- **Request raise** (`box-shadow: 0 6px 16px rgba(15,46,42,0.22)`): the raised amber Request button in the bottom bar.
- **Auth card** (`box-shadow: 0 24px 60px rgba(8,40,36,0.28)`): the glass card over the dimmed page.

### Named Rules
**The Glass Once Rule.** `backdrop-filter` appears only on the auth card (white 78%, blur 28px, saturate 1.5, over a page dimmed rgba(15,46,42,.28) and blurred 10px), with a solid white fallback. Nowhere else.

**The One Elevation Rule.** A surface declares a border or a shadow, not both.

## Shapes

Soft, friendly geometry. Cards and boards round at 14px, the board's inner frame at 10px, fields at 12px, chat bubbles at 18px with the corner nearest the sender tightened, sheets at 20px and the auth card at 28px. Every button, chip, tab-like toggle and the search are full pills. Avatars and icon badges are circles.

## Components

### Buttons
- **Shape:** full pill (9999px), at least 44px tall (52px for large).
- **Primary:** teal with white Bricolage label; hover deep teal.
- **Amber:** the request action and "share my number" confirm; ink label.
- **Outline:** white with a teal border and teal label; secondary actions (Notifications, Cancel, Sign out).
- **Danger:** a red outline opens a confirm; a solid red button inside the confirm does the deed.
- **Focus:** 2px teal outline, 2px offset; white on teal or ink surfaces.

### Chips
- **Style:** white pill with a field-edge border, Figtree semibold 15px; the whole pill is the hit area.
- **State:** selected fills teal with a check; segmented variant sits borderless on a surface track.

### Cards / Containers
- **Corner Style:** 14px.
- **Background:** white with a line border, or surface for placeholders and empty states.
- **Shadow Strategy:** none at rest; board lift on hover.
- **Internal Padding:** 16–20px.

### Inputs / Fields
- **Style:** white, 1px field-edge border, 12px radius, 44px tall, label above in 14px bold.
- **Focus:** teal outline and teal caret.
- **Error:** red border and a red message under the field, linked by aria-describedby.

### Navigation
- **Header:** white, logo left, Figtree links, amber Post a request pill.
- **Bottom bar (phone/tablet):** five slots, active slot teal, raised amber Request circle in the middle, unread count badge on Inbox.
- **Tabs:** icon plus label, ink underline on the active tab.

### Lists (inbox, notifications, account)
Rows divided by line rules, not boxed cards. Inbox rows lead with an initials avatar (teal-deep letters on board mist), name, time, subject and preview; unread rows get an amber-tint wash and an amber "New" pill. Notification rows lead with a type icon in a circle that turns amber while unread.

### Chat bubbles
Mine: teal with white text, right-aligned. Theirs: surface with ink text, left-aligned. Each carries a short Accra-time stamp. The composer is a pill-round textarea with a teal Send button, sticky above the bottom bar on phones.

### Request Board (signature)
Teal card (14px radius, 6px padding) holding a 1.5px white-38% frame at 10px radius; inside, the board-kind gold kind · place line, the white Bricolage title, and the budget and offer count. On a tile it lifts 2px on hover; on the request's own page it is the h1 hero. A board never shows the buyer's phone or name. The preview size (27px / 32px title, no link, no heading) is a sign that is not up yet: beside the request form, in home's opening and when a search finds nothing. Example boards and offers always sit with the words "Example offers", and never under words the visitor typed.

### Motion
One idea, from the logo: things arrive at the sign. Home's example offers slide in from both sides, and the mark's arrows come in after posting. Everything is at rest without motion under `prefers-reduced-motion`.

### Notices
Amber-tint with an amber border and alert icon for problems (announced at once); board-mist with a check icon for things that worked (announced politely). A standing fact keeps the amber look but is announced politely.

## Do's and Don'ts

### Do:
- **Do** show every buyer request as a Board, never as a plain list row.
- **Do** set prices in Bricolage 800 ink at 24px on laptop cards and 21px on phone cards (the responsive PriceTag).
- **Do** keep one amber action per screen: the request.
- **Do** keep 44px touch targets and AA contrast on white, teal and ink.
- **Do** respect `prefers-reduced-motion`: hover lifts and the auth card animation switch off.

### Don't:
- **Don't** use backdrop blur or glass anywhere but the auth card.
- **Don't** put amber text on white or use amber for body copy.
- **Don't** add labels or eyebrows above headings; the heading speaks for itself.
- **Don't** put a coloured stripe down one side of a card; use a full border or a tint.
- **Don't** use emoji or Unicode glyphs as icons; icons are Lucide at one stroke weight.
- **Don't** expose a buyer's phone on any public surface; it appears only inside a chat after they share it.
