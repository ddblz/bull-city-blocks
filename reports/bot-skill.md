# Bot skill curve

Adjustable bot vs. random, 2 players, base ruleset, 2000 games per skill, seats alternating.
Win rate is wins / games (a stalled game is not a win). 95% Wilson intervals.
Reproduce: `pnpm bot-skill`.

| Skill | Win rate | 95% CI | Stalls |
|---|---|---|---|
| 1 | 48.5% | 46.3% to 50.7% | 0 |
| 3 | 52.6% | 50.4% to 54.8% | 0 |
| 5 | 66.8% | 64.7% to 68.8% | 0 |
| 7 | 91.4% | 90.1% to 92.6% | 0 |
| 10 | 89.8% | 88.4% to 91.1% | 0 |
