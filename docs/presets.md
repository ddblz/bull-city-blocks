# Preset rule sets for the rules screen

> Research for #186. Docs and reports only: no ruleset, engine, bot or UI file changes in this PR. Every drafted follow-up issue carries the `draft` label and none is `ready`.

## 0. Summary

- A preset list should be a few games you would pick on purpose. Four of the five existing variants don't qualify: `upgrade-rent-up` and `wild-rent-5` change nothing measurable, `rodeo-cap-4` only matters at 6–10 players, and `builds-win` is a default-rule question (#162, #187, #189) rather than a style: even with the win-aware bot from #182 it stalls 16–48% of games at 3–5 players, so it is not ready to be offered as a plain preset.
- Six new candidates were measured with 10,000 games per player count, 2–10 players, against `base` on the same seeds. Three are clearly distinct and healthy (**quick-dash**, **slow-burn**, **big-table**), one is distinct in feel (**cutthroat**), one needs tuning before it ships (**family-table** stalls 6.6% of 5-player games), and one is a dead lever (**landlords**).
- Recommended list for the rules screen: **Classic** (`base`), then **quick-dash**, **slow-burn**, **big-table**, **cutthroat**, and **family-table** once its stalls are fixed. Follow-up drafts: #199, #200, #201, #202, #203.

### What this research can and cannot say

- Everything is measured with the `greedy` and `random` bots rotating through seats, on `main` at commit `4771957` (after #182 merged the win-aware greedy bot and #185 the rules screen). The six candidates all use the districts win, where the win-aware bot's scoring is "exactly as before" (its own doc comment), so the candidate numbers do not depend on #182. Nothing here says how any ruleset plays with people.
- The rules screen (#185) today offers five cards: Classic, Builds win, Rodeo cap 4, Pricier upgrades and Wild Rent 5 (`apps/web/src/presets.ts`). This research recommends replacing the last three; changing the screen is out of scope here.
- The simulator measures **rounds**, not minutes. The "about 15 minutes" idea in the issue cannot be checked; a round count is the honest unit.
- Win-rate-by-seat numbers are noisy at odd player counts in `base` itself (3p: 15.6 points between best and worst seat), so a seat-spread change is only worth noting when it is large.
- Tables below show means. The 95% intervals are in `reports/presets/<id>.md`.

## 1. Knob inventory

Every setting in `RuleSetSchema` (`packages/engine/src/ruleset.ts`), with its base value and what is already known about it. "Known" cites the existing reports; "untested" means no report has varied it yet.

| Knob (override path) | Base | What it does to play | Known so far |
|---|---|---|---|
| `districtsToWin` | 3 | How many different complete districts end the game (SPEC §3.2 step 4). The strongest length lever. | Measured in this research (§3): 2 districts cuts roundsToWin by 24–29%, 4 districts (with extra cash) adds 23–30%, with no stalls either way. |
| `win.require` / `win.buildsToWin` / `win.total` / `win.totalByPlayers` | `districts` / 3 / 5 / none | `builds` ends the game on 3 Landmarks or Icons sitting on complete districts. | `reports/builds-win.md` (regenerated with the win-aware greedy bot, #182): games run longer (2p 17.2 → 19.1 rounds, 6p 8.9 → 11.5) and still stall a lot at 3–5 and 9–10 players (3p 16%, 4p 29%, 5p 48%, 10p 19%). The earlier report, with a bot that did not know about builds, showed 17%, 31%, 49% and 20%, so teaching the bot about builds barely helped. The cause is not established here. |
| `draw.perTurn` / `draw.emptyHand` | 2 / 5 | Cards per turn. Drawing more speeds every plan up; drawing less starves rent and upgrades. | Untested. |
| `playsPerTurn` | 3 | Plays per turn. Rodeo-style stacking (rent plus Rent Hike) needs 2 plays. | Untested. |
| `hand.starting` / `hand.limit` | 5 / 7 | Opening hand and the discard limit. A low limit forces plays or banking. | Untested. |
| `roundLimit` | 60 | Where a game becomes a stall. | Never reached in the base ruleset. It only matters for `builds-win`. |
| `deckCopies` | 1 copy up to 5 players, 2 copies up to 10 | Deck size per player count. More copies means fewer reshuffles and longer table games. | The jump from 5 to 6 players is visible in every report (roundsToWin drops from 10.1 to 8.9 and keeps falling to 5.9 at 10p). |
| `payments.giveChange` / `payments.autoPay` | false / true | Whether overpaying returns change; whether the engine pays when there is no choice. | Untested. `giveChange` is a rules-complexity knob more than a length knob. |
| `upgrades.landmarkBonus` / `iconBonus` | 3 / 4 | Rent added by an upgrade on a complete district. | `reports/upgrade-rent-up.md`: +5 / +7 changes almost nothing (2p 17.20 → 17.11 rounds, no change at 3–10p). Upgrades are too scarce for the bonus to matter. |
| `actions.foodTruckRodeo.maxTargets` | unlimited | Players one Rodeo charges. | `reports/rodeo-cap-4.md`: no change at 2–5 players (a cap of 4 can't bind), longer games at 6–10p (e.g. 10p 4.8 → 7.1 rounds) and *higher* comeback rate. The hypothesis (lower comeback) was wrong. |
| `rent.pair.maxTargets` | unlimited | Players one pair-rent card charges. | Same report (the two caps ship together). |
| `actions.assessment.cap` | 5 | Most a target pays for Assessment. | Untested. |
| `actions.buyout.payCardValue` | true | Whether the buyer pays for the stolen property. | Untested. |
| `actions.hostileTakeover.playCost` | 2 plays | Plays a district steal consumes. | Untested. |
| `autoPassDefault` | true | Default for the per-player auto-pass preference. A UI default, not a balance knob. | n/a |
| `clock.onByDefault` / `turnSeconds` / `responseSeconds` | false / 90 / 20 | Online turn clock. The sim ignores it (SPEC §3.7). | Cannot be measured by `pnpm sim`. |
| `deck.counts.<card>` | per `content/durham.json` | Copies of any non-property card per deck copy (0 removes it). The broadest lever: it can remove whole families of cards. | `reports/wild-rent-5.md`: 5 Wild Rent instead of 3 changes roundsToWin by under 2% and comeback by under 4 points. Wild Rent is not a lever. |
| `deck.values.<card>` | per content | Bank value of a card. | Untested. |
| `deck.rent.<district>` | per content | A district's rent ladder. | Untested. |

Bot skill (`reports/bot-skill.md`): the adjustable bot's win rate against random climbs from 48.5% (skill 1) to 91.4% (skill 7) at 2 players, so a rules change that helps skilled players shows up as a higher greedy-versus-random gap.

## 2. Candidates

Each preset is a ruleset that `extends` `base` with the overrides shown. Names are original and use no business names. The hypotheses were written before the runs; the verdict column compares them with the numbers in §3.

| # | Preset | Blurb | Aimed at | Overrides on `base` | Hypothesis | Verdict |
|---|---|---|---|---|---|---|
| 0 | **Classic** | The standard game. | Everyone, first game | none (`base`) | n/a | n/a |
| 1 | **quick-dash** | First to 2 districts. | A short evening, 2–6 players | `districtsToWin: 2` | roundsToWin at least 20% lower; stall rate stays under 1% | **Holds.** 24–29% lower, 0.0% stalls |
| 2 | **slow-burn** | Four districts and fatter wallets. | Long games, planners | `districtsToWin: 4`, `deck.counts.cash-3: 6`, `deck.counts.cash-5: 5` | roundsToWin at least 20% higher; stall rate stays under 1% | **Holds.** 23–30% higher, at most 0.1% stalls |
| 3 | **big-table** | Three decks for the crowd, softer rent. | 6–10 players | `deckCopies` 1 / 2 / 3 copies at 5 / 7 / 10 players, `actions.foodTruckRodeo.maxTargets: 4`, `rent.pair.maxTargets: 4` | at 6–10 players, roundsToWin 1–2 higher; stall rate stays under 1%; no change at 2–5 | **Holds.** +0.8 to +2.3 rounds at 6–10, 0.0% stalls, identical at 2–5 |
| 4 | **cutthroat** | More steals, bigger hits. | Players who like conflict | `deck.counts.hostile-takeover: 4`, `actions.hostileTakeover.playCost: 1`, `actions.buyout.payCardValue: false`, `actions.assessment.cap: 8`, `deck.counts.food-truck-rodeo: 5` | same length as base; more comebacks | **Partly holds.** Length within 1%; comebacks up 1–4 points at 4–10 players (clear at 8–10) |
| 5 | **family-table** | Nobody steals from you. | Kids, relaxed tables | `deck.counts.hostile-takeover`, `buyout`, `swap-meet`, `assessment`, `construction-delay` all `0` | games a little shorter; stall rate stays under 10% | **Holds for the stated 10% bound, fails the 1% bar:** stalls 1.7% at 4p and 6.6% at 5p |
| 6 | **landlords** | A rent game. | Rent fans | `upgrades.landmarkBonus: 5`, `upgrades.iconBonus: 7`, `deck.counts.wild-rent: 5`, `deck.counts.rent-hike: 5` | rounds drop; rent-heavy play | **Fails.** Under 2% change on every metric |

Not simulated:

- **Quick clock.** A clock is a room setting, not a rule (SPEC §3.7), and the sim ignores it. The rules screen can offer a clock toggle next to any preset; 45 s per turn and 10 s per response is a sensible suggestion beside `quick-dash`.
- **Builds.** `builds-win` is measured by its own report (regenerated with the win-aware bot from #182). It stalls too often to be a preset, and it belongs to the default-rule discussion (#162, #187, #189). No new builds candidate was invented here.

The exact ruleset files used (the `id` was `preset-<name>` in the scratch files; saved reports use that id inside):

```json
{ "id": "preset-quick-dash", "extends": "base", "description": "First to 2 complete districts",
  "overrides": { "districtsToWin": 2 } }
{ "id": "preset-family-table", "extends": "base", "description": "No targeted attacks: Hostile Takeover, Buyout, Swap Meet, Assessment and Construction Delay removed",
  "overrides": { "deck.counts.hostile-takeover": 0, "deck.counts.buyout": 0, "deck.counts.swap-meet": 0,
                 "deck.counts.assessment": 0, "deck.counts.construction-delay": 0 } }
{ "id": "preset-cutthroat", "extends": "base", "description": "More steals and bigger hits",
  "overrides": { "deck.counts.hostile-takeover": 4, "actions.hostileTakeover.playCost": 1,
                 "actions.buyout.payCardValue": false, "actions.assessment.cap": 8, "deck.counts.food-truck-rodeo": 5 } }
{ "id": "preset-big-table", "extends": "base", "description": "Three deck copies at 8-10 players, Rodeo and pair rent capped at 4 targets",
  "overrides": { "deckCopies": [{ "maxPlayers": 5, "copies": 1 }, { "maxPlayers": 7, "copies": 2 }, { "maxPlayers": 10, "copies": 3 }],
                 "actions.foodTruckRodeo.maxTargets": 4, "rent.pair.maxTargets": 4 } }
{ "id": "preset-slow-burn", "extends": "base", "description": "4 complete districts to win, more cash in the deck",
  "overrides": { "districtsToWin": 4, "deck.counts.cash-3": 6, "deck.counts.cash-5": 5 } }
{ "id": "preset-landlords", "extends": "base", "description": "Rent game: bigger upgrade bonuses and more rent cards",
  "overrides": { "upgrades.landmarkBonus": 5, "upgrades.iconBonus": 7, "deck.counts.wild-rent": 5, "deck.counts.rent-hike": 5 } }
```

These files were kept on a scratch branch only and were **not** committed (they are committed by the follow-up variant PRs).

## 3. Measurements

Command, run once per candidate (the ruleset file placed in `rulesets/` for the run only):

```
pnpm sim --base base --variant preset-<name> --games 10000
```

- 10,000 games per player count for each of `base` and the candidate, 2 to 10 players, bots `greedy,random` rotating seats.
- Both rulesets play the **same seeds**, `sim:<players>:<game>`, so the `base` rows are identical in every table.
- Raw output is saved as `reports/presets/<name>.md` and `.json` (the report's own table headings call the candidate `preset-<name>`).
- "greedy bot win rate" is the sim's `botWinRate.greedy`: wins per seat occupied by the greedy bot. The random bot gets the rest.

**roundsToWin (mean rounds)**

| Ruleset | 2p | 3p | 4p | 5p | 6p | 7p | 8p | 9p | 10p |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `base` | 17.20 | 14.05 | 11.69 | 10.09 | 8.85 | 7.97 | 7.17 | 6.54 | 5.93 |
| `quick-dash` | 13.13 | 10.39 | 8.60 | 7.44 | 6.28 | 5.63 | 5.06 | 4.63 | 4.19 |
| `family-table` | 16.98 | 14.09 | 11.59 | 9.72 | 8.49 | 7.52 | 6.70 | 6.07 | 5.49 |
| `cutthroat` | 17.21 | 13.98 | 11.67 | 10.12 | 8.93 | 8.01 | 7.23 | 6.59 | 6.03 |
| `big-table` | 17.20 | 14.05 | 11.69 | 10.09 | 9.60 | 9.09 | 8.76 | 8.46 | 8.27 |
| `slow-burn` | 21.42 | 17.63 | 14.53 | 12.43 | 11.46 | 10.25 | 9.21 | 8.39 | 7.64 |
| `landlords` | 17.38 | 14.14 | 11.78 | 10.22 | 8.96 | 8.07 | 7.23 | 6.62 | 6.04 |

**stallRate (% of games)**

| Ruleset | 2p | 3p | 4p | 5p | 6p | 7p | 8p | 9p | 10p |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `base` | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| `quick-dash` | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| `family-table` | 0.0 | 0.1 | 1.7 | 6.6 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| `cutthroat` | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| `big-table` | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| `slow-burn` | 0.0 | 0.0 | 0.0 | 0.1 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| `landlords` | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |

**comebackRate (% of games past round 5)**

| Ruleset | 2p | 3p | 4p | 5p | 6p | 7p | 8p | 9p | 10p |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `base` | 4.8 | 12.8 | 20.7 | 28.0 | 31.4 | 34.6 | 33.7 | 34.1 | 31.7 |
| `quick-dash` | 4.2 | 10.9 | 17.7 | 23.8 | 28.5 | 30.4 | 32.8 | 32.9 | 33.6 |
| `family-table` | 5.3 | 13.6 | 20.0 | 24.1 | 29.0 | 31.8 | 31.3 | 31.7 | 32.4 |
| `cutthroat` | 5.2 | 14.2 | 23.0 | 29.1 | 34.5 | 36.8 | 37.3 | 38.5 | 35.9 |
| `big-table` | 4.8 | 12.8 | 20.7 | 28.0 | 33.4 | 33.9 | 36.6 | 36.3 | 36.6 |
| `slow-burn` | 5.1 | 13.5 | 21.6 | 28.5 | 34.6 | 37.6 | 37.7 | 37.7 | 36.4 |
| `landlords` | 5.0 | 12.9 | 19.2 | 26.9 | 32.2 | 33.8 | 34.7 | 34.8 | 33.5 |

**greedy bot win rate (% of wins per greedy seat; the rest are random seats)**

| Ruleset | 2p | 3p | 4p | 5p | 6p | 7p | 8p | 9p | 10p |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `base` | 86.5 | 59.1 | 47.0 | 38.2 | 31.5 | 27.0 | 23.7 | 21.1 | 18.9 |
| `quick-dash` | 83.5 | 57.8 | 45.7 | 37.1 | 30.9 | 26.5 | 23.2 | 20.5 | 18.5 |
| `family-table` | 84.2 | 58.5 | 46.0 | 35.1 | 31.9 | 27.2 | 23.9 | 21.2 | 19.0 |
| `cutthroat` | 88.5 | 59.5 | 46.9 | 38.1 | 31.4 | 27.0 | 23.7 | 21.0 | 18.9 |
| `big-table` | 86.5 | 59.1 | 47.0 | 38.2 | 31.5 | 27.0 | 23.7 | 21.1 | 19.1 |
| `slow-burn` | 85.0 | 59.9 | 48.0 | 38.8 | 31.9 | 27.3 | 24.1 | 21.3 | 19.2 |
| `landlords` | 87.5 | 59.3 | 47.5 | 38.2 | 31.8 | 27.1 | 23.8 | 21.0 | 19.1 |

**seat spread (highest minus lowest seat win rate, in points)**

| Ruleset | 2p | 3p | 4p | 5p | 6p | 7p | 8p | 9p | 10p |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `base` | 0.1 | 15.6 | 0.4 | 8.5 | 0.6 | 4.2 | 0.6 | 3.1 | 1.3 |
| `quick-dash` | 0.0 | 13.6 | 1.2 | 7.3 | 0.6 | 3.7 | 1.3 | 2.2 | 1.3 |
| `family-table` | 0.1 | 16.2 | 0.6 | 7.1 | 0.6 | 4.3 | 1.6 | 2.9 | 0.6 |
| `cutthroat` | 0.1 | 16.3 | 1.0 | 8.6 | 0.7 | 4.3 | 0.9 | 2.7 | 1.1 |
| `big-table` | 0.1 | 15.6 | 0.4 | 8.5 | 1.3 | 6.4 | 0.9 | 5.8 | 1.0 |
| `slow-burn` | 0.2 | 18.2 | 1.1 | 10.4 | 0.9 | 4.3 | 1.1 | 3.1 | 1.1 |
| `landlords` | 0.9 | 18.0 | 0.9 | 8.3 | 0.9 | 4.8 | 0.7 | 4.1 | 0.9 |

### What the table shows

- **quick-dash** cuts roundsToWin by 24% at 2p to 29% at 6–10p and never stalls. Comebacks fall at 2–7 players (5p 28.0% → 23.8%) and stay level at 8–10.
- **slow-burn** adds 23–30% rounds and stays under 0.1% stalls. The greedy bot's edge hardly moves (2p 86.5% → 85.0%), so skill still counts.
- **big-table** is identical to `base` at 2–5 players (the third copy only applies above 7 players and the caps cannot bind below 5), and adds 0.8 rounds at 6p up to 2.3 at 10p. Comeback rises at 8–10 (+2 to +5 points). Seat spread is wider at 7p and 9p, a thing to watch in the follow-up.
- **cutthroat** keeps the pace and raises comebacks, most clearly at 8–10 players (+3.6 to +4.4 points). Greedy-versus-random barely changes.
- **family-table** is only 1–7% shorter and stalls at 4–5 players (1.7%, 6.6%). Steals are what lets a player finish a district someone else is also building, so removing all of them is too blunt.
- **landlords** moves every metric by less than 2%. Raising upgrade bonuses and adding Wild Rent and Rent Hike copies does nothing, which matches `upgrade-rent-up` and `wild-rent-5`.

## 4. Existing variants

The numbers below come from each variant's own committed report, so each uses the `base` of the day it was run.

**The `rodeo-cap-4` report was made against an older base** (its 2p base is 15.16 rounds; the other three reports and this research have 17.20). Its base column cannot be compared with the others. The *shape* of its result is still informative (nothing at 2–5 players, longer games at 6–10), and `big-table` re-measures it on the current base.

Selected player counts (full tables are in `reports/<id>.md`):

| Variant | Players | roundsToWin base → variant | stallRate base → variant | comebackRate base → variant |
|---|---|---|---|---|
| `builds-win` | 2 | 17.20 → 19.11 | 0.0 → 1.6 | 4.8 → 4.4 |
| `builds-win` | 4 | 11.69 → 12.08 | 0.0 → 29.4 | 20.7 → 19.0 |
| `builds-win` | 6 | 8.85 → 11.50 | 0.0 → 2.0 | 31.4 → 30.3 |
| `builds-win` | 8 | 7.17 → 9.63 | 0.0 → 8.8 | 33.7 → 30.6 |
| `builds-win` | 10 | 5.93 → 8.14 | 0.0 → 19.1 | 31.7 → 25.2 |
| `rodeo-cap-4` | 2 | 15.16 → 15.16 | 0.0 → 0.0 | 6.2 → 6.2 |
| `rodeo-cap-4` | 4 | 10.06 → 10.06 | 0.0 → 0.0 | 21.5 → 21.5 |
| `rodeo-cap-4` | 6 | 7.45 → 8.08 | 0.0 → 0.0 | 27.9 → 29.2 |
| `rodeo-cap-4` | 8 | 5.88 → 7.52 | 0.0 → 0.0 | 27.7 → 30.3 |
| `rodeo-cap-4` | 10 | 4.83 → 7.05 | 0.0 → 0.0 | 26.4 → 29.7 |
| `upgrade-rent-up` | 2 | 17.20 → 17.11 | 0.0 → 0.0 | 4.8 → 4.6 |
| `upgrade-rent-up` | 4 | 11.69 → 11.60 | 0.0 → 0.0 | 20.7 → 20.2 |
| `upgrade-rent-up` | 6 | 8.85 → 8.79 | 0.0 → 0.0 | 31.4 → 31.7 |
| `upgrade-rent-up` | 8 | 7.17 → 7.14 | 0.0 → 0.0 | 33.7 → 33.8 |
| `upgrade-rent-up` | 10 | 5.93 → 5.91 | 0.0 → 0.0 | 31.7 → 31.5 |
| `wild-rent-5` | 2 | 17.20 → 17.36 | 0.0 → 0.0 | 4.8 → 4.8 |
| `wild-rent-5` | 4 | 11.69 → 11.71 | 0.0 → 0.0 | 20.7 → 20.1 |
| `wild-rent-5` | 6 | 8.85 → 9.00 | 0.0 → 0.0 | 31.4 → 31.3 |
| `wild-rent-5` | 8 | 7.17 → 7.26 | 0.0 → 0.0 | 33.7 → 35.1 |
| `wild-rent-5` | 10 | 5.93 → 6.03 | 0.0 → 0.0 | 31.7 → 32.8 |

| Variant | Decision | Reason from its report |
|---|---|---|
| `upgrade-rent-up` | **Retire** as a preset | roundsToWin moves by under 1% at every player count (2p 17.20 → 17.11, 10p 5.93 → 5.91), and stall and comeback rates stay level. Under the districts win it has no effect. If #162 makes builds the default rule, upgrades become the win path and the bonus may start to matter; test it there, not here. |
| `wild-rent-5` | **Retire** | Rounds change by under 2% (2p 17.20 → 17.36, 10p 5.93 → 6.03), comeback is within the interval or moves a point or so. The report's hypothesis (more comebacks) was not supported. There is no game anyone would choose on purpose here. `landlords` confirms the same family of changes is flat. |
| `rodeo-cap-4` | **Retire as a preset, absorbed by `big-table`** | It has no effect below 6 players because a cap of 4 cannot bind there. At 6–10 players its own report shows longer games and a *higher* comeback rate (10p 4.83 → 7.05 rounds, comeback 26.4% → 29.7%, against its older base), the opposite of its hypothesis. The cap is meaningful only at big tables, so it lives inside the big-table preset. |
| `builds-win` | **Not a preset: fold into the default question (#162 / #187 / #189), or retire if combo-win replaces it** | With the win-aware greedy bot (#182) it still runs up to about 40% longer at 6–10 players (6p 8.85 → 11.50 rounds, 10p 5.93 → 8.14) and stalls 16.2% of 3-player, 29.4% of 4-player and 47.8% of 5-player games, and 19.1% at 10p. Teaching the bot about builds changed those numbers by 1–2 points, so the stalls are a property of the rule with these bots, not of an unaware bot as the first report suspected. A rule that stalls half of 5-player games cannot be a pick-it-on-purpose style. |

## 5. Recommendation

### Ranked shortlist for the rules screen

| Rank | Preset | Why | Follow-up draft |
|---|---|---|---|
| 0 | **Classic** (`base`) | The reference game; first card on the screen. | none |
| 1 | **quick-dash** | The clearest, cleanest effect (about 25–29% fewer rounds, 0% stalls, every player count). The only short-game option. | #199 |
| 2 | **slow-burn** | The mirror image: about 25% longer, no stalls. Together with quick-dash it gives a length dial. | #200 |
| 3 | **big-table** | Fills a real gap: base games at 8–10 players last only 5–7 rounds. No effect below 6 players, so the screen should show it only when 6 or more players are seated. | #201 |
| 4 | **cutthroat** | Same pace, a different feel, and it avoids stalls. Five knobs move at once, so its follow-up must report them one at a time. | #202 |
| 5 | **family-table** | Wanted by the owner's brief, but only after the stalls are tuned out. It ships only if a variant gets under 1% stalls at every player count. | #203 |

Not recommended as presets: `landlords`, `upgrade-rent-up`, `wild-rent-5`, `rodeo-cap-4` (see §4).

### Which existing variants to promote to the default

None, on the evidence here. The measured effect of `upgrade-rent-up` and `wild-rent-5` is too small to justify changing the default; the question of builds is open until #182 lands and #187/#189 report. The rules screen should not offer a preset that is merely a smaller or larger version of the default.

### Drafted follow-up issues (all labeled `draft`, none `ready`)

Each needs its own `reports/<id>.md` under CLAUDE.md rule 7.

- #199 `variant: quick-dash`
- #200 `variant: slow-burn`
- #201 `variant: big-table`
- #202 `variant: cutthroat`
- #203 `variant: family-table` (tune the stalls first)

## 6. Reproducing the numbers

```
# for each <name> in quick-dash family-table cutthroat big-table slow-burn landlords:
#   save the matching JSON from §2 as rulesets/preset-<name>.json (scratch, do not commit)
pnpm sim --base base --variant preset-<name> --games 10000
```

Games use the seeds `sim:<players>:<game>` for `<game>` = 0 to 9999 at each player count. Raw results: `reports/presets/<name>.json` and `.md`. The comparison tables in §3 are generated from those JSON files (`counts[].base` and `counts[].variant`).

The existing-variant numbers in §4 come from `reports/builds-win.json`, `reports/rodeo-cap-4.json`, `reports/upgrade-rent-up.json` and `reports/wild-rent-5.json`.
