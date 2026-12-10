# Table redesign

The table redesign is specified by six mockup artboards, saved here as HTML with a PNG of each at its design size. They started on a claude.ai design canvas; these files are now the source every issue in the series points at.

**These are layout and style references, not specs.** `docs/SPEC.md` and `content/durham.json` decide what things are called and what they do. The mockups shorten some district names to fit (for example "N. Durham", "Am. Tobacco", "RTP"); use the real names from the content file. Where a mockup disagrees with the game, the game wins. The "What not to take" list in `../README.md` applies here too.

## The artboards

| Artboard | HTML | Screenshot | Design size |
|---|---|---|---|
| Laptop: your turn | `laptop-your-turn.html` | `laptop-your-turn.png` | 1280×800 |
| Laptop: dragging a card with a target | `laptop-dragging.html` | `laptop-dragging.png` | 1280×800 |
| Laptop: play or bank | `laptop-play-or-bank.html` | `laptop-play-or-bank.png` | 1280×800 |
| Tablet, portrait | `tablet-portrait.html` | `tablet-portrait.png` | 820×1180 |
| Phone, portrait | `phone-portrait.html` | `phone-portrait.png` | 390×844 |
| Phone, landscape | `phone-landscape.html` | `phone-landscape.png` | 844×390 |

The HTML files are static and self-contained apart from a Google Fonts stylesheet (Epilogue, JetBrains Mono, Plus Jakarta Sans). Open them in a browser at the design size. The `<script type="text/x-dc">` block at the end of each file is inert export residue and can be ignored. The mockups use inline CSS and inline SVG; the real app does the same, with no new dependencies.

## Design rules

### A table, not panels

- **Seats across the top.** Each opponent sits at the top edge with a name, a fan of card backs, a card count, their bank total and their sets laid out in front of them as real set blocks, not text chips.
- **Piles and a play area in the middle.** The draw pile, the discard pile and a play area where the card being played is laid face up.
- **Your sets and bank in front of you.** Your sets sit along the lower left; your bank is a pile at the far right end of that row.
- **The hand fanned along the bottom edge.** Whole cards, fanned; a held card lifts out of the fan and leaves a gap.
- **Settings, log and rules live in menus and drawers**, not on the table.

### Direct manipulation

1. **Cancel is the default.** Releasing anywhere that isn't a lit target, or back in the hand, cancels. A card commits only on something that means something.
2. **Only legal targets light up.** Everything else dims. A card with a target is dropped on that target; there is no generic play area to hit by mistake.
3. **Play and bank are different places and different movements.** Play is up, to the middle of the table. Bank is sideways, onto your own bank pile at the far end of your row. The two are never next to each other.
4. **Every option is labelled with its outcome in words**, for example `PLAY · Draw 2 cards` and `BANK · +$1, no effect`. Colour never carries the meaning alone.
5. **Properties and wilds never show a bank zone**, because they can't be banked. Only action, rent, Landmark and Icon cards can go either way. Both are final and use a play.

### Mouse and finger numbers

| | Mouse | Finger |
|---|---|---|
| Precision | Precise; zones can be smaller. Hover expands a zone's label. | The fingertip hides the card, so the card **rides 56 px above the fingertip**. |
| Where it lands | The pointer. | **The card's centre decides where it lands**, not the fingertip. |
| Zone size | Can be small. | **At least 88 px.** |
| Commit | Release commits. | A zone must be hovered for **about 150 ms** before a release counts, so a flick can't commit. |

On a phone, tap is the main way and drag the extra: tap a card, then use two clearly different buttons on opposite sides of it, `Play` (or tap a lit target) and `Bank +$3, no effect`.

### Phones

- **Portrait:** opponents across the top, your table in the middle, the hand along the bottom edge.
- **Landscape:** closest to holding cards. Hand on the bottom edge, opponents along the top, your sets in the middle.

## Open questions, with a default for each

Build to the default until a playtest says otherwise.

| Question | Default |
|---|---|
| Felt and wood, or the cream paper look the app has now? | **Felt and wood**, as in the mockups. |
| Seating for 5–10 players: seats around the table, or a strip with one opponent in focus? | **Seats across the top**, as drawn for 4. For 5–10, they shrink and wrap, with the current player's seat kept in view (the detail is issue #124). |
| Does the log live in a drawer, or a small ticker always on screen? | **A drawer**, opened from the log button in the top bar. |
| Banking a valuable action card (a $4 or $5 one): extra friction, or trust the layout? | **No extra friction** until playtests say otherwise. The layout (a separate place, a sideways movement, the outcome in words) is the guard. |
