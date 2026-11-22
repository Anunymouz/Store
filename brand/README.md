# Needam brand

**Name:** Needam. From Pidgin "I need am" ("I need it").
**Tagline:** Say what you need. Sellers come to you.
**Mark:** four arrows pointing in to a shopping bag. Sellers come to you, the buyer.

## Files
| File | Use |
|---|---|
| `needam-mark.svg` | Icon only: teal arrows, amber bag. Light backgrounds. |
| `needam-mark-white.svg` | Icon only: white arrows, amber bag. Teal or dark backgrounds. |
| `needam-logo.svg` / `needam-logo-white.svg` | Icon + wordmark. The wordmark is live text in Space Grotesk 700. Convert to outlines before sending to print. |
| `needam-app-icon.svg` | 512×512 app / PWA icon: teal rounded square, white arrows, amber bag. Export PNGs at 192, 512 (and a maskable variant) for the web manifest. |

## Colours
| Name | Hex | Use |
|---|---|---|
| Teal | `#0B7A6F` | Primary: logo, header, main buttons. White text on it passes contrast. |
| Amber | `#FFB020` | Accent: the bag, highlights. Never use for body text on white. |
| Mint white | `#ECF6F4` | Page background. |
| Ink | `#0F2E2A` | Body text. |
| Muted | `#2E5D57` | Secondary text. |

## Type
Space Grotesk (Google Fonts): 700 for headings and the wordmark, 500 for UI.

## Geometry (64×64 grid)
Arrows are chevrons, stroke 5, round caps, tips at 12 / 52. Bag body is 18×14 at (23, 29), radius 3; the handle is a 4.5-radius arc, stroke 3. The bag sits inside the arrows with at least 6 units of clear space on every side, so nothing touches.

## Splash screen
Design: "Splash screen" artboard on the logo canvas (https://claude.ai/artifact/X8gDjk5xRDDbCf9M38HE7P).
1. Teal background. The four white arrows slide in one after another (top, right, bottom, left), about 0.15 s apart.
2. The amber bag pops into the centre, with a soft amber ring rippling out.
3. "needam" rises in, then the tagline types out: *Say what you need. Sellers come to you.*
4. About 4 s in total, then it fades to the home page: the marketplace, with the amber **Request** button in the centre of the bottom bar.
Plays on **every screen size**: phone, tablet, laptop and desktop. It's a full-window teal overlay with the animation centred; on screens 1024px and wider the mark and wordmark scale up about 1.5× and the tagline stays on one line. Rules: a **Skip** button is always visible (on desktop, Esc and Enter also skip). Show the full splash only on the first visit (and when launched as an installed app); later visits get a short 1 s version or none. With "reduce motion" turned on, show the final frame without animation. It must not block the page from loading behind it.
