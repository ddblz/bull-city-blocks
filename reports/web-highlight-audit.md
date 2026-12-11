# Web stray-highlight audit (#248)

Method: headless Chromium against `pnpm play` + `pnpm dev:web`, reduced motion on, 1 human + 2 bots (greedy, random). After each state settled (1.5 s) every element was scanned for a computed `outline`, `box-shadow`, and `::before`/`::after` with content, plus the classes/attributes `.is-changed`, `.is-turn`, `[data-drop-state]`. Baseline decorative shadows (card faces, pile backs, laydown, table vignette, turn pill, pips, dialog) are excluded below. Tab order walked at 1280 and 390 px.

| State | Width | Result |
| --- | --- | --- |
| Start, idle, mouse nowhere | 1280, 390 | Only `.plate.is-turn` (intended, no outline). No ring. |
| Card selected by mouse | 1280, 390 | Drop targets (`your-row`, `play-area`, `bank-pile`, `pile-item`) lit `valid` while selected. Intended. |
| Escape after selecting | 1280 | `card-select` keeps a focus ring: it is `:focus-visible` because a key was pressed. Intended. |
| After playing / banking / discarding | 1280, 390 | Drop-target highlights all cleared. `.is-changed` stays on the pile/bank that just changed, by design until the next move (`playback.ts`, #99). |
| Payment dialog | 1280 | Only the dialog shadow. Nothing else lit. |
| Response (Accept) dialog | 1280, 390 | Only the dialog shadow and the previous move's `.is-changed`. |
| After payment / accept | 1280, 390 | Nothing left lit apart from `.is-changed` of the move just made. |
| Choice sheet ("Play as…") | 390 | Sheet shadow only. Closing it leaves nothing lit. |
| Targeting / swap | 1280 | Valid targets lit while chosen; cleared after the move (covered by `Table.close.test.tsx`, #149). |
| Game over | - | **Not reached** in the browser runs (games did not finish inside the session). Not verified. |

## `:focus-visible` via Tab

At 1280 and 390 the order is: menu, log, speed, map, discard pile, three bank piles, first hand card, then back to the page. Each stop has a 3 px solid ring and matches `:focus-visible`. After a mouse click on a button, focus is on the button, `:focus-visible` is false and the outline is `none`.

## Result

No highlight outlived its cause, so no CSS changes. Not covered: game over, the phone payment dialog (the script's driver could not complete it), map highlights (#242, #244). The opponent whole-tray outline is out of scope: #243 is merged.
