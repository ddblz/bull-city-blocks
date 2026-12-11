# Bull City Blocks — Product & Rules Spec

> Status: **DRAFT v0.2: owner feedback on v0.1 incorporated, awaiting final approval.**

## 1. What we're building

An original, online, fast set-collection card game themed on Durham, NC: its streets, neighborhoods and landmarks. Players collect **districts** (property sets), charge each other rent, build up districts with **Landmarks** and **Icons**, and use action cards. The first player to finish **3 complete districts** wins. The game supports **2–10 players**.

The project has two equally important halves:

1. **A playable game.** It starts as a local CLI or hot-seat game, then becomes online multiplayer in the browser.
2. **A rules lab.** Every rule is data or a pluggable hook, so a pull request can propose a **rule variant** and back it up with a **simulation report** that compares it against the baseline.

### Originality guardrail

The game is in the same *genre* as other property-trading card games, and it borrows common genre mechanics: set collection, rent, steal and counter cards, building upgrades. It must **not** use another game's name, trademarks, card list, card text, art or trade dress. All card names, card text and art are our own. Durham places are used as public geographic names. We avoid business names and logos; landmarks are named the way a map would name them.

## 2. Goals and non-goals

| v0 goals | Non-goals for now |
|---|---|
| Deterministic rules engine with complete test coverage of the rules in this doc | Accounts, login, persistence beyond a single game |
| Bots that can play full games at every player count from 2 to 10 | Monetization, ads, app stores |
| Simulation CLI that compares rule variants with statistics | Fancy art or animation: plain readable cards first |
| Online play for 2–10 friends through a shareable room link, with an optional turn clock | Matchmaking, ranking, chat |
| Rule variants defined as JSON files, plus optional code hooks | Mobile-native apps (the web UI should still work on phones) |
| **Hosting stays on free tiers** (§7) | Paid infrastructure |

## 3. Baseline rules (`rulesets/base.json`)

Every number in **bold** is a ruleset parameter and can be changed by a variant.

### 3.1 Setup
- **2–10** players.
- **Deck size scales with the number of players:** 2–5 players use **1** copy of the deck (155 cards), and 6–10 players use **2** copies (310 cards).
- Shuffle and deal **5** cards to each player. The starting player is chosen at random using the game's seeded RNG.

### 3.2 Turn structure
1. **Draw:** your turn starts waiting for you to take your draw, and `draw` is the only legal move. It draws **2** cards, or **5** if your hand is empty (1 under Construction Delay), and starts the Play phase. Online, the player taps the draw pile.
2. **Play:** make up to **3** plays. A play is one of:
   - Put a property into your **tableau**.
   - Put a cash card, or an action, rent, Landmark or Icon card face-down as cash at its value, into your **bank**. A Landmark or Icon can be banked whether or not you have a district to play it on.
   - Play an action or rent card for its effect. It then goes to the discard pile.
   - Play a Landmark or Icon onto one of your complete districts (§3.5).
   You may also **rearrange your wild properties** during your turn. This is free and does not count as a play. Each wild can be moved once per turn.
3. **Discard:** if you have more than **7** cards in hand, discard down to **7**.
4. **Win check:** if you have **3** complete districts at any moment, you win immediately, even during another player's turn. They must be 3 *different* districts: two complete sets of the same district count once. This is the **Classic** rule (`base`). The recommended ruleset, `combo-win` (§5), wins on a total of complete districts plus builds instead, and new rooms start on it; the table shows each player's progress as "n/T" with its districts and builds.

### 3.3 Running out of cards
When the draw pile is empty, shuffle the discard pile to form a new draw pile. If both are empty, draw as many cards as are available.

### 3.4 Paying debts
- You pay with any combination of bank cards and tableau cards (properties, Landmarks, Icons). **No change is given.**
- If you can't cover a debt, you pay everything you have and the rest is forgiven.
- **When there's no choice to make, payment happens automatically.** If the debt is at least as large as everything you own, the engine pays all of it for you. No information is revealed by this, because banks and tableaux are public.
- **Autopay is a per-player preference, and you can change it at any time. It starts off.**
  - **Off:** when you have a choice, you pick the cards to pay with.
  - **On:** when you owe a debt you can cover, the engine pays it for you at once, choosing the cards by this rule, in this order: (1) **overpay as little as possible**; (2) among the choices that overpay equally, **use cash (your bank) before properties** and other tableau cards, which means the fewest tableau cards; (3) then the **fewest cards**; (4) then the lowest card ids, so the choice is always the same.
  - A debt you can't cover is paid in full by the rule above for everyone, and the rest is forgiven.
  - Nothing is revealed: banks and tableaux are public, and your hand is never used.
- Cards in your hand can never be used to pay.
- Properties you receive as payment go into your tableau. Cash and upgrade cards (Landmarks and Icons) go to your bank.

### 3.5 Districts, rent and upgrades
- A district is **complete** when you hold its set size of properties in it.
- **Rent** for a district is set by how many of its properties you hold, using the district's rent ladder. If you hold two sets of the same district, rent uses the set that charges more, counting its upgrades.
- **Landmark** (like a house): played on one of your complete districts, it adds **+3** rent. One per district.
- **Icon** (like a hotel): played on a complete district that already has a Landmark, it adds **+4** rent. One per district.
- Transit can't take upgrades.
- If a district stops being complete, for example because you paid a debt with one of its properties, its upgrades go to your bank as cash at their card value. (`combo-win` keeps them until the set is emptied or taken; Hostile Takeover and Buyout move or remove a set's builds with it, and a build counts toward winning wherever it sits, §5.) An Icon whose Landmark leaves the district goes to your bank too.
- Extra properties beyond the set size start a second, separate set of that district.

### 3.6 Responding to actions (Appeal and auto-pass)
- When an action card targets you, you may play **Appeal** from your hand to cancel it. Rent cards count as actions here. This does not use one of your plays.
- The attacker may Appeal your Appeal, and so on. Whoever played the last unanswered Appeal wins the exchange.
- **Auto-pass is a per-player preference, and you can change it at any time.**
  - **On (the default):** if you have no Appeal in hand, the engine accepts the action for you immediately.
  - **Off:** you're always asked, even when you can't Appeal. This hides what your hand holds from how fast you respond, and it is the way to play when you want that.
  - Timing is a **guideline, not a rule**. With human players, bluffing is part of the game: taking your time with no Appeal in hand, or answering quickly while holding one, is a legitimate play. In online play the server adds a short random delay before showing an auto-pass, as a **default** that makes an auto-pass look like a considered answer. It is not a guarantee, and the web client's playback (other players' plays are laid down one at a time, at a speed each player picks) does not try to hide it. The delay is the server's `revealDelayMs` option, which stays adjustable. The engine's rules do not change.
- If you hold an Appeal, you're always asked, whatever your setting.

### 3.7 Turn clock (online, optional)
- The clock is set per room by the host. It is **off by default**.
- When it's on, each turn, starting with its draw, gets **90 s** and each response or payment gets **20 s**.
- When time runs out, the engine makes the **timeout move**, which is always the same for the same situation:

| Situation | Timeout move |
|---|---|
| Draw | Draw your cards, then the clock starts again for the Play phase |
| Play | End the turn |
| Discard | Discard the lowest-value cards |
| Respond | Accept the action |
| Pay | Pay automatically using the fewest cards, spending bank cash before properties and lowest-value cards first |

- Online, a player who has to watch other players' plays before their own prompt appears gets **13 extra seconds** on the server's timer, so playback never counts against them. The clock the client shows still counts the ruleset's seconds from when their prompt appears.
- Simulations ignore the clock.

### 3.8 Game length limit
A game that reaches **60** full rounds ends as a **stall**. For simulations, stalls are a metric, not a winner.

## 4. Deck (`content/durham.json`): one copy is 155 cards

> Streets and landmarks are draft content for the owner to edit. Counts, values and rent ladders are tunable.

### 4.1 Districts: 14 districts, 40 property cards

| District | Set size | Properties | Rent ladder | Card value |
|---|---|---|---|---|
| Old West Durham | 2 | Ninth St, Hillsborough Rd | 1 / 2 | 1 |
| Walltown | 2 | Onslow St, Berkeley St | 1 / 2 | 1 |
| East Durham | 3 | Angier Ave, Driver St, Holloway St | 1 / 2 / 3 | 1 |
| Hayti | 3 | Fayetteville St, Lawson St, Alston Ave | 1 / 2 / 4 | 2 |
| North Durham | 3 | Roxboro St, Club Blvd, Guess Rd | 1 / 2 / 4 | 2 |
| The Eno | 3 | West Point on the Eno, Few's Ford, Penny's Bend | 1 / 2 / 4 | 2 |
| Trinity Park | 3 | Watts St, Buchanan Blvd, Trinity Ave | 2 / 3 / 6 | 3 |
| Forest Hills | 3 | University Dr, Beverly Dr, Forest Hills Park | 2 / 3 / 6 | 3 |
| Brightleaf | 3 | Gregson St, Duke St, Morgan St | 2 / 3 / 6 | 3 |
| American Tobacco | 3 | Blackwell St, Pettigrew St, Mangum St | 2 / 4 / 6 | 3 |
| Downtown | 3 | Main St, Corcoran St, Chapel Hill St | 2 / 4 / 7 | 4 |
| Duke | 3 | West Campus, East Campus, Erwin Rd | 3 / 5 / 8 | 4 |
| RTP | 2 | Research Triangle Park, Southpoint | 3 / 8 | 4 |
| Transit | 4 | Durham Station, Amtrak Station, GoDurham, Durham Freeway | 1 / 2 / 3 / 4 | 2 |

The districts are grouped into **7 pairs**, which rent cards and wilds use: Old West Durham/Walltown, East Durham/Hayti, North Durham/The Eno, Trinity Park/Forest Hills, Brightleaf/American Tobacco, Downtown/Duke, and RTP/Transit.

### 4.2 Wild properties: 9 cards
- 7 two-district wilds, one for each pair. Each has the card value of the higher district in its pair.
- 2 **Bull City Wild** cards that count as any district. Value 0, and they can't be used to pay a debt.
- Every complete district needs at least 1 non-wild property.

### 4.3 Upgrades: 30 cards
The names are flavor only. Any Landmark works on any eligible district, and so does any Icon.

| Type | Count | Value | Cards |
|---|---|---|---|
| **Landmark** (+3) | 18 | 3 | Carolina Theatre, Museum of Life and Science, Durham Central Park, Hayti Heritage Center, Golden Belt, Sarah P. Duke Gardens, Durham Farmers' Market, Bennett Place, Erwin Mill, Duke Homestead, Stagville, Eno River State Park, Duke Lemur Center, Maplewood Cemetery, Durham Athletic Park, Pauli Murray Center, Rock Quarry Park, Durham County Courthouse |
| **Icon** (+4, needs a Landmark) | 12 | 4 | DPAC, DBAP, Duke Chapel, The Water Tower, Major the Bull, Cameron Indoor Stadium, Hill Building, The Smokestack, Old Bull Durham Factory, Eno River Footbridge, Durham Station Clock, Hayti Gateway |

### 4.4 Cash: 24 cards
| Value | 1 | 2 | 3 | 4 | 5 | 10 |
|---|---|---|---|---|---|---|
| Count | 7 | 6 | 4 | 3 | 3 | 1 |

### 4.5 Action cards: 35 cards

| Card | Count | Value | Effect |
|---|---|---|---|
| Walk-Off Win | 9 | 1 | Draw 2 cards. |
| Food Truck Rodeo | 3 | 2 | Every other player pays you 2. At most **∞** players are charged. |
| Assessment | 3 | 3 | One player pays you 1 per property they own, up to **5**. |
| Buyout | 4 | 3 | Take one property from a player's *incomplete* set. **You pay them its card value.** |
| Swap Meet | 4 | 3 | Swap one of your properties with one from another player's set. Both must come from *incomplete* sets. |
| Hostile Takeover | 2 | 5 | Take a complete district, along with its upgrades, from one player. **Costs 2 plays.** |
| Appeal | 4 | 4 | Cancel an action that targets you (§3.6). |
| Construction Delay | 3 | 2 | The target player draws only 1 card on their next turn. |
| Rent Hike | 3 | 1 | Play together with a rent card to double that rent. Counts as a play. |

### 4.6 Rent cards: 17 cards
- 14 pair rent cards, 2 for each of the 7 pairs. Every other player pays you rent for one of your districts in that pair. At most **∞** players are charged. Value 1.
- 3 **Wild Rent** cards: one player of your choice pays rent for any one of your districts. Value 3.

**One copy: 40 + 9 + 30 + 24 + 35 + 17 = 155 cards.** Games with 6–10 players use 2 copies.

## 5. Rule variants

A variant is a JSON file in `rulesets/` that `extends` another ruleset and overrides parameters. Example:

```json
{
  "id": "rodeo-cap-4",
  "extends": "base",
  "description": "Food Truck Rodeo and pair rent cards charge at most 4 players",
  "hypothesis": "At 8–10 players: fewer single-turn blowouts and lower comeback rate; no change at 2–4 players",
  "predictions": [
    { "metric": "comebackRate", "players": [8, 10], "expect": "lower" },
    { "metric": "comebackRate", "players": [2, 4], "expect": "same" }
  ],
  "overrides": { "actions.foodTruckRodeo.maxTargets": 4, "rent.pair.maxTargets": 4 }
}
```

`predictions` makes the hypothesis checkable. Each prediction names a simulation metric (`stallRate`, `comebackRate`, `turnsToWin`, `roundsToWin` or `reshuffles`), a range of player counts, and whether the variant should come out `lower`, `higher` or the `same` as base. `pnpm sim --base base --variant <id>` runs both rulesets on the same seeds and writes `reports/<id>.md`, which gives each prediction a verdict computed from the data. A prediction is **supported** when the 95% confidence intervals show the predicted change at every player count it covers (or overlap, for `same`). It is **not supported** when they show the opposite at any of them. Otherwise it is **inconclusive**.

A variant can also change the deck through the ruleset's `deck` section, without editing `content/`:

- `deck.counts.<card id>`: copies of a card per deck copy (0 removes it). Property cards can't be changed this way.
- `deck.values.<card id>`: a card's value, for any card, including properties.
- `deck.rent.<district id>`: a district's rent ladder. It must have one step per property in the set.

```json
{ "overrides": { "deck.counts.walk-off-win": 6, "deck.values.hostile-takeover": 4, "deck.rent.duke": [3, 5, 9] } }
```

Counts are per deck copy, so a 6–10 player game still doubles them. An unknown card or district id is an error.

For online play, a room's host can also apply overrides to the chosen ruleset for that room only. They use the same paths and checks as a variant's `overrides`, and they aren't simulated. To make a room's rules permanent, export them as a variant and open a pull request with its simulation report.

If a variant can't be expressed with parameters, it may add a **rule hook**: a small, pure function registered at a named extension point, such as `onRentCalculated` or `canTarget`. Hooks are allowed only in `packages/engine/src/hooks/`, and each needs its own tests.

Every variant pull request **must include a simulation report** that compares the variant with `base`.

### Variants

| Variant | Change | Report |
|---|---|---|
| `rodeo-cap-4` | Food Truck Rodeo and pair rent charge at most 4 players | `reports/rodeo-cap-4.md` |
| `big-table` | Preset for 6–10 players: 3 deck copies at 8–10 players (`deckCopies`), and Food Truck Rodeo and pair rent charge at most 4 players. No change at 2–5 players. | `reports/big-table.md` |
| `family-table` | No steals or targeted attacks: Hostile Takeover, Buyout, Assessment and Construction Delay removed from the deck (Swap Meet stays, as a trade). Chosen from three options so that stallRate stays under 1% at 2–10 players | `reports/family-table.md` |
| `builds-win` | Win with 3 **builds** (`win.require: "builds"`, `win.buildsToWin: 3`) instead of 3 complete districts. A build is a Landmark or an Icon on one of your complete districts (a district with both counts 2; two sets of one district count once). It is checked like §3.2 step 4, even during another player's turn. A district that stops being complete loses its builds (§3.5). | `reports/builds-win.md` |
| `cutthroat` | More steals and bigger hits: 4 Hostile Takeovers per deck copy that cost 1 play instead of 2 (`deck.counts.hostile-takeover: 4`, `actions.hostileTakeover.playCost: 1`), Buyout is free: you don't pay the card value (`actions.buyout.payCardValue: false`), Assessment capped at 8 (`actions.assessment.cap: 8`), 5 Food Truck Rodeos (`deck.counts.food-truck-rodeo: 5`). Same pace as base; more comebacks at 4–10 players. | `reports/cutthroat.md` |
| `combo-win` | **Recommended** (new rooms start on it; Classic stays as `base`). Win when **complete districts + builds ≥ T** (`win.require: "total"`, `win.total: 7`, `win.totalByPlayers: [{ "players": [7, 10], "total": 5 }]`: T is 7 at 2–6 players and 5 at 7–10; a `totalByPlayers` entry whose range holds the player count wins over `win.total`, which wins over the default 5). T comes from the sweep (#189, `reports/combo-win-sweep.md`): 7 fits 2–6 players (stall rate at most 1.5%, rounds to win -17% to +18% of Classic); at 7–10 it runs +24% to +38% longer, while 5 gives -13% to 0%. Checked like §3.2 step 4, even during another player's turn. Each complete district counts 1 and each build (Landmark or Icon) counts 1, so a district with both counts 3; any mix that reaches the total wins. Also `upgrades.onIncomplete: true`: a Landmark or Icon can go on any of your sets (an Icon still needs a Landmark on that set). When a set stops being complete its upgrades **stay**; they go to the bank only when the set is emptied. Builds count wherever they sit (one Landmark and one Icon per district). The rent bonus applies only to complete sets. Base keeps `"districts"` and `false`. | `reports/combo-win.md` |
| `combo-win-sweep` | Not a ruleset: the table across T=3 to 7 (the `combo-win-3` to `combo-win-7` files were removed once their reports were kept) and the recommended T (7 passes the 2–6 player test; 5 fits 7–10). §3 is unchanged. | `reports/combo-win-sweep.md` |
| `quick-dash` | Win with 2 complete districts (`districtsToWin: 2`) instead of 3. The room clock suggestion (45 s turn, 10 s response) is a room setting, not part of the ruleset. | `reports/quick-dash.md` |
| `slow-burn` | Win with 4 complete districts (`districtsToWin: 4`) and more mid-value cash (`deck.counts.cash-3: 6`, `cash-5: 5`) | `reports/slow-burn.md` |

### Large-table questions to test first
"Every other player pays" effects get much stronger with 10 players: a Food Truck Rodeo at 10 players collects 18. The first variants should test `maxTargets` caps and the deck-copy thresholds, and possibly a 2-districts-to-win rule for 2 players later.

## 6. Simulation metrics

Every metric is reported **separately for each player count from 2 to 10**.

| Metric | Why it matters |
|---|---|
| Win rate by seat (95% confidence interval) | First-player advantage and fairness |
| Turns and rounds to win (mean, median, p90) | Pace. The draw is a move of its own, so it is not counted in turns. Matters most at 10 players |
| Stall rate | Whether the game can get stuck |
| Comeback rate: the winner was last in completed districts at round 5 | Swinginess |
| Card impact: win rate when a card is played vs. not played | Overpowered or useless cards |
| Bot-strength spread: greedy bot vs. random bot win rate | Whether skill matters |
| Deck reshuffles per game | Whether the deck is too small for a given player count |

A variant "changes the game" for a metric when the 95% confidence intervals don't overlap.

## 7. Hosting (free tier)

| Part | Plan |
|---|---|
| Web client | Static build on **Cloudflare Pages** (free) |
| Game server | **Cloudflare Workers with one Durable Object per room** (free plan). The Durable Object runs the same engine, holds the room state and WebSockets, and owns the turn-clock timers |
| Fallback | Render free web service. It sleeps when idle, with a cold start of about a minute |
| CI | GitHub Actions: keep the pipeline fast, because private repos have a monthly free-minutes quota |

The engine is pure, so it can be moved between hosts.

**Free-tier limits** (Workers Free plan, checked 2026-11-27 against Cloudflare's docs; they change, so re-check them before relying on them):

| Limit | Free plan | What it means here |
|---|---|---|
| Worker requests | 100,000 / day, reset 00:00 UTC | Room creation and the lobby's `/rulesets` and `/content` fetches. Gameplay is on WebSockets, not requests |
| Worker CPU time | 10 ms per request | Fine: the Worker only routes; the game runs in the Durable Object |
| Durable Objects | SQLite-backed only | The room class uses `new_sqlite_classes` |
| Durable Object requests | 100,000 / day | WebSocket connects and alarms count; incoming WebSocket messages are billed at 20:1 |
| Durable Object duration | 13,000 GB-s / day | Hibernating WebSockets don't accrue duration while a room waits |
| SQLite rows written | 100,000 / day; each `setAlarm` counts as one | A room saves once per change and moves its alarm only when the next timer changes: about 2 writes per move. A 4-player game in `do.test.ts` (183 moves) took 350, so roughly 280 such games a day |
| SQLite rows read | 5,000,000 / day | One read when a room wakes |
| Storage | 5 GB per account, 1 GB per object; a key and value together up to 8 MB | A saved room is one value: about 70 KB at the end of that game |
| WebSocket message size | 32 MiB | Far above any state message |
| Pages builds | 500 / month | The deploy uploads a prebuilt `apps/web/dist` with `wrangler pages deploy` |

Not re-checked: Pages limits on files per site and file size, which the build is far below.

**Abuse and cost limits** (#128). `POST /rooms` is limited to 10 rooms per minute per client address (`CF-Connecting-IP`), using Cloudflare's rate limiting binding `ROOM_LIMITER` in `apps/worker/wrangler.jsonc`, so a refused request creates no Durable Object and adds no Durable Object traffic. Over the limit the Worker answers `429` with `Retry-After: 60`. `pnpm play` applies the same limit in memory. New room codes are 12 characters; older 8-character rooms still work. Owner steps that can't be done in code:

1. **Billing alert:** if the account is ever moved to a paid plan, set one in the Cloudflare dashboard (Manage account → Notifications → Add, a usage-based billing notification) so a burst can't run up a bill unnoticed.
2. **See usage:** Workers & Pages → the `bull-city-blocks` Worker → Metrics shows requests and errors; Storage & Databases → Durable Objects shows Durable Object requests, duration and storage. On the free plan, check these when the game goes offline before the 00:00 UTC reset.
3. **Optional:** a Cloudflare dashboard rate-limit rule (Security → WAF → Rate limiting rules) on `POST /rooms` can be added on top. It is not needed for the in-code limit.

**Custom domain** (optional, #51). Without one, the site is at `bull-city-blocks.pages.dev` and the server at its `workers.dev` address. To use your own domain, which costs the yearly registration fee (about $10–15) and nothing else:

1. Register the domain with Cloudflare (Domain Registration), or move its nameservers to Cloudflare, so it is a zone in the same account.
2. Add two GitHub repo **variables** (Settings → Secrets and variables → Actions → Variables), for example `WEB_DOMAIN` = `play.example.com` and `API_DOMAIN` = `api.example.com`. Set both or neither. They are not secrets, and the domain name is not committed to the repo.
3. Add these zone permissions to the deploy API token, limited to that zone: **Zone → DNS → Edit**, **Zone → Workers Routes → Edit** and **Zone → Zone → Read**. Keep the account permissions it already has (Workers Scripts: Edit, Cloudflare Pages: Edit).
4. Run the Deploy workflow. It deploys the Worker with `wrangler deploy --domain "$API_DOMAIN"`, builds the web client against `https://$API_DOMAIN`, and attaches `$WEB_DOMAIN` to the Pages project through Cloudflare's API (`wrangler` can't), including its CNAME record.

A value that isn't a plain hostname, or only one of the two variables, fails the workflow before anything is deployed. The `workers.dev` and `pages.dev` addresses keep working alongside the custom ones.

**Security headers** (#130). The deploy writes `apps/web/dist/_headers` (from `pagesHeaders` in `scripts/pages-headers.ts`) so every page gets a Content-Security-Policy that allows scripts and connections only to the site itself and the game server's `https:`/`wss:` origin (plus the Google Fonts stylesheet and fonts), `frame-ancestors 'none'`, `nosniff`, a `strict-origin-when-cross-origin` referrer policy and a Permissions-Policy that turns off camera, microphone and location. Local builds don't need it.

## 8. Milestones

| # | Milestone | Done when |
|---|---|---|
| M0 | Repo, guardrails and CI | CI runs lint, typecheck, test and diff size checks, and branch protection is on |
| M1 | Rules engine | Every rule in §3–4 is implemented with tests, seeded games replay identically, and 2–10 players work |
| M2 | Bots and simulation CLI | `pnpm sim --ruleset base --players 2-10 --games 10000` produces the report in §6 |
| M3 | Variant pipeline | A variant pull request automatically gets a short-run simulation comparison posted |
| M4 | Online play | 2–10 players can finish a game in the browser using a room link, with the turn clock and auto-pass, on the free tier |
| M5 | Polish | Card art, Durham map view, mobile layout |

## 9. Decisions log
| Question | Decision |
|---|---|
| Name | Bull City Blocks |
| Neighborhoods | Added Trinity Park, The Eno, Walltown and Forest Hills, for 14 districts |
| Player count | 2–10. The deck doubles at 6 or more players |
| Upgrades | Generic Landmark (house) and Icon (hotel) cards named after Durham landmarks |
| Win condition | Recommended `combo-win`: complete districts + builds reach 7 (5 at 7–10 players), from the T sweep (#189, #162). Classic (3 complete districts) stays as `base` and a preset. `quick-dash` and `slow-burn` are Classic-based |
| Hosting | Free tier only |
| Turn clock | Optional per room, off by default |
| Auto-pass | Per-player preference, on by default |
