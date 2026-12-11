# Simulation findings

One row per report in `reports/`. Numbers are copied from the reports, not re-run. Update this file in the same PR that adds or changes a report (see `docs/WORKFLOW.md`).

Key numbers are base → variant at 2–6 players. Verdicts are the ones printed in each report.

| Variant id | Hypothesis | Verdict | Key numbers (2–6 players) | Follow-up | Report |
|---|---|---|---|---|---|
| `rodeo-cap-4` | At 8–10 players: fewer single-turn blowouts and lower comeback rate; no change at 2–4 players | not supported | stallRate 0.0% at every count. roundsToWin 15.16→15.16, 12.27→12.27, 10.06→10.06, 8.64→8.64, 7.45→8.08 | none | [report](../reports/rodeo-cap-4.md) |
| `builds-win` | Winning from 3 builds on complete districts is a different path, not a harder one: stallRate stays under 10% at 2–6 players | not supported | stallRate 1.6%, 16.2% (3p), 29.4% (4p), 47.8%, 2.0%. roundsToWin 17.20→19.11, 14.05→15.02, 11.69→12.08, 10.09→9.82, 8.85→11.50 | #182, #187 | [report](../reports/builds-win.md) |
| `wild-rent-5` | More single-target, any-district rent raises comeback rate at 2–6 players, with rounds to win the same or lower | not supported | stallRate 0.0% at every count. roundsToWin 17.20→17.36, 14.05→14.12, 11.69→11.71, 10.09→10.18, 8.85→9.00 | none | [report](../reports/wild-rent-5.md) |
| `upgrade-rent-up` | Higher upgrade bonuses end games faster without stalling more | inconclusive | stallRate unchanged (0.0% at every count). roundsToWin 17.20→17.11, 14.05→13.93, 11.69→11.60, 10.09→10.02, 8.85→8.79 | none | [report](../reports/upgrade-rent-up.md) |
| `bot-skill` | Bot win rate against random rises with the skill setting | n/a (curve, not a variant) | win rate at skill 1, 3, 5, 7, 10: 48.5%, 52.6%, 66.8%, 91.4%, 89.8% (2 players, base ruleset) | none | [report](../reports/bot-skill.md) |
| `combo-win` | pending | pending | pending | #187, #188 | pending |
| `combo-win-sweep` | pending | pending | pending | #189 | pending |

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
