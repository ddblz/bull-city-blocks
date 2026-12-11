# Simulation findings

One row per report in `reports/`. Numbers are copied from the reports, not re-run. Update this file in the same PR that adds or changes a report (see `docs/WORKFLOW.md`).

Key numbers are base → variant at 2–6 players. All variant reports were regenerated for #162, when the comeback leader changed from "most complete districts" to "most progress toward the ruleset's win condition"; comebackRate values from earlier reports are stale. Verdicts are the ones printed in each report.

| Variant id | Hypothesis | Verdict | Key numbers (2–6 players) | Follow-up | Report |
|---|---|---|---|---|---|
| `rodeo-cap-4` | At 8–10 players: fewer single-turn blowouts and lower comeback rate; no change at 2–4 players | not supported | stallRate 0.0% at every count. roundsToWin 17.20→17.20, 14.05→14.05, 11.69→11.69, 10.09→10.09, 8.85→9.60 | none | [report](../reports/rodeo-cap-4.md) |
| `builds-win` | Winning from 3 builds on complete districts is a different path, not a harder one: stallRate stays under 10% at 2–6 players | not supported | stallRate 1.6%, 16.2% (3p), 29.4% (4p), 47.8%, 2.0%. roundsToWin 17.20→19.11, 14.05→15.02, 11.69→12.08, 10.09→9.82, 8.85→11.50 | #182, #187 | [report](../reports/builds-win.md) |
| `wild-rent-5` | More single-target, any-district rent raises comeback rate at 2–6 players, with rounds to win the same or lower | not supported | stallRate 0.0% at every count. roundsToWin 17.20→17.36, 14.05→14.12, 11.69→11.71, 10.09→10.18, 8.85→9.00 | none | [report](../reports/wild-rent-5.md) |
| `upgrade-rent-up` | Higher upgrade bonuses end games faster without stalling more | inconclusive | stallRate unchanged (0.0% at every count). roundsToWin 17.20→17.11, 14.05→13.93, 11.69→11.60, 10.09→10.02, 8.85→8.79 | none | [report](../reports/upgrade-rent-up.md) |
| `bot-skill` | Bot win rate against random rises with the skill setting | n/a (curve, not a variant) | win rate at skill 1, 3, 5, 7, 10: 48.5%, 52.6%, 66.8%, 91.4%, 89.8% (2 players, base ruleset) | none | [report](../reports/bot-skill.md) |
| `bot-skill-combo-win` | The adjustable bot's win rate against random still rises with skill under `combo-win` | n/a (curve, not a variant) | win rate at skill 1, 3, 5, 7, 10: 51.8%, 51.0%, 75.0%, 94.2%, 92.5% (2 players, 2,000 games per skill) | none | [report](../reports/bot-skill-combo-win.md) |
| `quick-dash` | roundsToWin is lower than base by at least 20% at 2–10 players; stallRate stays under 1%; comebackRate the same or lower at 2–6 players | inconclusive | stallRate 0.0% at every count. roundsToWin 17.20→13.13, 14.05→10.39, 11.69→8.60, 10.09→7.44, 8.85→6.28 | none | [report](../reports/quick-dash.md) |
| `combo-win` | Total of 5 (districts + builds) with upgrades on incomplete sets: stallRate stays under 10% and not above base, roundsToWin higher or the same, comebackRate the same | not supported | stallRate 0.0% at every count. roundsToWin 17.20→14.33, 14.05→13.25, 11.69→12.05, 10.09→11.40, 8.85→10.42. comebackRate same at 2–3p, higher at 4–6p (20.7%→22.4%, 28.0%→30.6%, 31.4%→34.5%) | #188, #189 | [report](../reports/combo-win.md) |
| `big-table` | roundsToWin at 8–10 players is higher than base by at least 1.5 rounds; stallRate stays under 1% at 6–10 players | supported | stallRate 0.0% at every count. roundsToWin 8.85→9.60, 7.97→9.09, 7.17→8.76, 6.54→8.46, 5.93→8.27 (6–10p). A caps-only run matches it (9p 8.53), so the Rodeo and pair-rent caps explain almost all of it and the third deck copy adds about nothing | #201 | [report](../reports/big-table.md) |
| `slow-burn` | roundsToWin is higher than base by at least 20% at 2–10 players; stallRate stays under 1% | supported | stallRate 0.0% at every count except 0.1% at 5p. roundsToWin 17.20→21.42, 14.05→17.63, 11.69→14.53, 10.09→12.43, 8.85→11.46. `districtsToWin: 4` alone gives about 83% of the extra length; the cash change adds 0.3–0.7 rounds, outside the CI | #200 | [report](../reports/slow-burn.md) |
| `cutthroat` | Same pace as base with a different feel: roundsToWin the same at 2–10 players, stallRate the same, comebackRate higher at 8–10 players | not supported | stallRate 0.0% at every count. roundsToWin 17.20→17.21, 14.05→13.98, 11.69→11.67, 10.09→10.12, 8.85→8.93 (10p: 5.93→6.03, the only count that differs). comebackRate 4.8%→5.2%, 12.8%→14.2%, 20.7%→23.0%, 28.0%→29.1%, 31.4%→34.5%; at 8–10p 33.7%→37.3%, 34.1%→38.5%, 31.7%→35.9%. The Hostile Takeover count (4) drives the comeback change | none | [report](../reports/cutthroat.md) |
| `family-table` | With no steals or targeted attacks but Swap Meet kept, stall rate stays under 1% at 2–10 players and rounds to win stay close to base | not supported | stallRate 0.0% at every count except 0.1% at 5p. roundsToWin 17.20→16.29, 14.05→13.29, 11.69→10.99, 10.09→9.41, 8.85→8.22 (5–8% shorter; the "same" prediction fails on the intervals). The all-five-removed version stalled 6.8% at 5p and 1.7% at 4p; keeping Swap Meet fixes it | none | [report](../reports/family-table.md) |
| `combo-win-3` | Total of 3: stallRate under 10% and roundsToWin the same as base at 2–6 players (strict form of the #189 test) | not supported | stallRate at most 0.0%. roundsToWin 17.20→5.91, 14.05→5.17, 11.69→4.51, 10.09→4.18, 8.85→3.86. See the sweep for the within-25% test | #189 | [report](../reports/combo-win-3.md) |
| `combo-win-4` | Total of 4: stallRate under 10% and roundsToWin the same as base at 2–6 players (strict form of the #189 test) | not supported | stallRate at most 0.0%. roundsToWin 17.20→7.93, 14.05→7.09, 11.69→6.32, 10.09→5.97, 8.85→5.49. See the sweep for the within-25% test | #189 | [report](../reports/combo-win-4.md) |
| `combo-win-5` | Total of 5: stallRate under 10% and roundsToWin the same as base at 2–6 players (strict form of the #189 test) | not supported | stallRate at most 0.0%. roundsToWin 17.20→10.23, 14.05→9.29, 11.69→8.36, 10.09→7.90, 8.85→7.23. See the sweep for the within-25% test | #189 | [report](../reports/combo-win-5.md) |
| `combo-win-6` | Total of 6: stallRate under 10% and roundsToWin the same as base at 2–6 players (strict form of the #189 test) | not supported | stallRate at most 0.3%. roundsToWin 17.20→12.30, 14.05→11.30, 11.69→10.20, 10.09→9.71, 8.85→8.87. See the sweep for the within-25% test | #189 | [report](../reports/combo-win-6.md) |
| `combo-win-7` | Total of 7: stallRate under 10% and roundsToWin the same as base at 2–6 players (strict form of the #189 test) | not supported | stallRate at most 1.5%. roundsToWin 17.20→14.33, 14.05→13.25, 11.69→12.05, 10.09→11.40, 8.85→10.42. See the sweep for the within-25% test | #189 | [report](../reports/combo-win-7.md) |
| `combo-win-sweep` | There is a T where stallRate is under 10% and roundsToWin is within 25% of base's at 2–6 players | supported | T=7 is the only T that passes: stallRate at most 1.5% (5p), roundsToWin -17% to +18% vs base at 2–6p. T=3 to 6 are 28–66% shorter at 2p. At 7–10p T=7 runs +24% to +38% longer | #162 | [report](../reports/combo-win-sweep.md) |

## What we've learned

- Winning by builds stalls games at 3–5 players. stallRate was 16.2% at 3p, 29.4% at 4p and 47.8% at 5p, against 0.0% for base.
- Rodeo caps, five Wild Rent cards and higher upgrade bonuses did not move stallRate.
- Higher upgrade bonuses did not change roundsToWin beyond the confidence intervals.

## Open questions

| Question | Answered by |
|---|---|
| Is the `builds-win` stall caused by the greedy bot not playing for builds? | #182 |
| Does a combined districts + builds total avoid the stall? | #187 |
| Does the greedy bot need to know the combined total to play it well? | #188 |
| What total of districts + builds should win? | #189 |
| Should winning by builds become the default rule? | #162 |
