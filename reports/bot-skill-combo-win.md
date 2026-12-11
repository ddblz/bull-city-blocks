# Bot skill curve

Adjustable bot vs. random, 2 players, combo-win ruleset, 2000 games per skill, seats alternating.
Win rate is wins / games (a stalled game is not a win). 95% Wilson intervals.
Reproduce: `pnpm bot-skill --ruleset combo-win`.

| Skill | Win rate | 95% CI |
|---|---|---|
| 1 | 51.8% | 49.6% to 54.0% |
| 3 | 51.0% | 48.9% to 53.2% |
| 5 | 75.0% | 73.0% to 76.8% |
| 7 | 94.2% | 93.1% to 95.1% |
| 10 | 92.5% | 91.3% to 93.6% |
