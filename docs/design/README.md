# UI mockups

Mockups made in Google Stitch for the M5 polish work (issues #56–#62). They are in `stitch/`, kept under the folder names Stitch exported them with: each screen has a `screen.png` (the picture) and a `code.html` (Stitch's own markup), and `bull_city_blocks/DESIGN.md` is the design-system document (colours, type, spacing, elevation, components).

**These are layout and style references, not specs.** SPEC.md and the game's content files decide what the game does and what things are called. Where a mockup disagrees, the game wins.

## Which screen each M5 issue should look at

| Issue | Look at |
|---|---|
| #56 Design tokens, fonts and dark mode | `bull_city_blocks/DESIGN.md` (colours, type, radii, elevation) |
| #57 The card face | `card_component_sheet_districts` |
| #58 Table layout, desktop and tablet | `game_table_your_turn_light_mode`, `game_table_dark_mode` |
| #59 Table layout, phones | `6_player_mobile_game_table` |
| #60 Lobby, rules editor, game over | `lobby_game_setup` |
| #61 Recap, payment, response and choice panels | `recap_payment_choice_flows` |
| #62 Durham map view | none: the mockups don't include a map |

## Table redesign (supersedes the Stitch table layouts)

The table redesign in [`table-redesign/`](table-redesign/README.md) supersedes the Stitch table layouts (`game_table_your_turn_light_mode`, `game_table_dark_mode`, `6_player_mobile_game_table`) wherever they differ. The Stitch screens still apply to everything the redesign doesn't cover: tokens, the card face, lobby, recap and choice panels. The redesign mockups are layout and style references, not specs, like the Stitch ones.

| Issue | Look at (in `table-redesign/`) |
|---|---|
| #115 Menu and drawers | `laptop-your-turn` (top bar) |
| #116 Table surface | `laptop-your-turn` |
| #117 Piles | `laptop-your-turn`, `laptop-play-or-bank` |
| #118 Hand | `laptop-your-turn`, `laptop-dragging` |
| #119 Drag | `laptop-dragging` |
| #120 Play or bank | `laptop-play-or-bank` |
| #121 Touch and keyboard | `phone-portrait`, `laptop-play-or-bank`; the finger numbers in the README |
| #122 Tablet | `tablet-portrait` |
| #123 Phones | `phone-portrait`, `phone-landscape` |
| #124 5–10 players | none: the mockups show 4 players; see the open question in the README |
| #125 Cleanup | all |

## Landing page

The landing page mockup (#131) is in [`landing/`](landing/): `laptop.dc.html` and `phone.dc.html` are the two artboards ("Landing, laptop" 1280 wide, "Landing, phone" 390 wide) saved from the design canvas, with a PNG of each (`laptop.png` at 1280×1560, `phone.png` at 390×1900). `built-1280x800.png` and `built-390x844.png` show the page as built. The `.dc.html` files expect a `support.js` that isn't saved, so open the PNGs instead. #183 brought the card art to the page: a fanned hand of real cards in the hero, a strip of the 14 district tiles, and card pictures on the turn steps and ways to play; `built-1280x800.png` and `built-390x844.png` were retaken. They are a layout and style reference, not a spec: the mockup's `Trinity Park` rent of `$4` is a placeholder (the page reads rent from `content/durham.json`), and its `#how` and `#ways` anchors can't be used with hash routing.

## What not to take from them

1. **Another game's wording.** "Just Say No", "Deal Breaker", and a `$3M`-style currency. SPEC §1 forbids this. Use our names (Appeal, Hostile Takeover, plain `$`) and the card names in `content/durham.json`.
2. **Business names and a company line.** "Lucky Strike Tower", "CCB Plaza", and the "© 2025 Bull City Gaming Co." footer. CLAUDE.md rule 9: no business names or logos.
3. **Banks drawn as protected or face-down** ("Safe from rent"). In our rules banks are public, and rent is paid from them (SPEC §3.4).
4. **Placeholder numbers.** Rent ladders, the 110-card print deck, the 45 s clock, the deck count. Real values come from the ruleset and `content/durham.json`.
5. **Things the game doesn't have.** Avatars and photos, ping, QR pass, sound, a trade zone, a "Pass" button, a PDF export, and the Neighborhoods, Rules and Trade tabs.
6. **Their tech.** The `code.html` files use the Tailwind CDN, an icon font and Google-hosted photos. Take colours, type and layout only, in plain CSS with inline SVG icons, and no new dependencies.

## Known inconsistencies in the mockups

- `DESIGN.md` gives two terracotta reds (`#A6331B` in the token list, `#C84B31` in the prose). #56 picks which to use where, by contrast.
- The district colours in `DESIGN.md` claim AA/AAA contrast, but some (for example the golden tobacco with white text) won't reach 4.5:1. #56 tests this and adjusts.

## Playing action cards

[`action-cards/`](action-cards/) holds four boards saved from the design canvas for #151: `Highlights` (the one highlight language: can be picked, pointing at it, cannot be picked, already chosen), `SwapStep1`, `SwapStep2` and `SwapDone` (Swap Meet in two steps, then the result card). Each is a `.dc.html` plus a 1280×800 PNG; open the PNGs, because the `.dc.html` files expect a `support.js` that isn't saved. They are layout and style references, not specs.

## End-of-game map

[`map-builds/`](map-builds/) holds two boards saved from the design canvas for #179: `laptop` ("Game over, laptop", 1280×800) and `phone` ("Game over, phone", 390×1000), each a `.dc.html` plus a PNG. The PNGs were rendered from the saved HTML with a plain browser, not the canvas viewer; the `.dc.html` files expect a `support.js` that isn't saved, so open the PNGs. `built-1280x900.png` and `built-390x844.png` show the game-over map as built. They are layout and style references, not specs. [`map-163/`](map-163/) is the in-play Neighborhoods map; the end-of-game map is separate.

## Rules screen

The rules screen mockup (#185) is in [`rules-screen/`](rules-screen/): `laptop.dc.html` and `phone.dc.html` are the two artboards ("Rules, laptop" 1280×900 and "Rules, phone" 390×1020) saved from the design canvas, with a PNG of each (`laptop.png`, `phone.png`, at 2×). The `.dc.html` files expect a `support.js` that isn't saved, so open the PNGs instead. The screen has three layers: preset cards ("Start from"), plain-language controls ("Tune it"), and a "Your game" side card with the differences from the preset, plus the old generated form under "Advanced". The mockup's "Win by" toggle waits for #162; until then the screen has a districts-to-win stepper. It is a layout and style reference, not a spec: the card pictures come from `content/art/` through `artUrl`, not from the mockup's drawings.
