# TAO Fantasy — scoring design (draft)

## The core idea

A subnet's fantasy value comes from three live on-chain signals:

| Signal | What it means in the game | Source |
|---|---|---|
| **Emission share** | Scoring power — how much of the network's new TAO the subnet earns | `/v2/subnets/` `emission_percent` |
| **dTAO price momentum** | Form — is the market backing this subnet right now? | `price_evolution_d_7` |
| **Validator health** | Fitness — a subnet with live, numerous validators is reliable | `/metagraph/{netuid}/` validator count |

## Weekly score (0–100, Phase 1)

```
score = 50 * (emission_percent / max_emission_percent)      # 0–50, scoring power
      + 30 * clamp((price_change_7d + 20) / 40, 0, 1)       # 0–30, form (-20%..+20% maps to 0..30)
      + 20 * min(validators / 16, 1)                        # 0–20, fitness (unknown -> 10 neutral)
```

Worked example (live data, 7 Dec 2026): Targon (#4) — emission 6.25% of the
network max 13.04% → 24.0 pts; 7d price −1.79% → 13.7 pts; 13 validators →
16.2 pts. **Total ≈ 53.9.** lium.io (#51) — emission 13.04% → 50.0 pts;
7d −8.19% → 8.9 pts; 10 validators → 12.5 pts. **Total ≈ 71.4** — the
emission leader still tops the board despite a bad week on price.

## Salary cap (the draft)

- **Salary = dTAO price** (TAO per alpha). Expensive subnet, expensive pick.
- **Cap: 0.10 TAO total for 5 picks** (tunable; the top-5 subnets by market
  cap cost ~0.29 TAO combined, so nobody can draft all stars).
- This is the whole game: a cheap riser (e.g. a small subnet at 0.003 TAO
  with strong emission growth) can outscore a star. Drafting is picking
  value, not picking the leaderboard top 5.

## Weekly seasons (Phase 2)

- Scores snapshot every Monday 00:00 UTC from fresh fetches; a season is 4
  weekly rounds. Team score = sum of its 5 subnets' weekly scores.
- One free transfer per week; extra transfers cost 5 points. Prevents
  constant re-drafting to chase last week's winner.

## Anti-gaming notes

- **Emission is hard to fake:** it is allocated by the chain's own incentive
  mechanism, not by anything the game controls. A subnet cannot inflate its
  fantasy score without genuinely earning emission.
- **Price is capped in influence (30 pts max)** so a short pump can't win a
  week alone; the 7-day window (not 1h/24h) blunts flash moves.
- **Validator health rewards real decentralisation:** subnets with 0–2 live
  validators score near 0 on fitness, so a one-validator vanity subnet
  can't ride emission alone.
- **No self-scoring:** the game never writes to the chain and never pays
  out based on its own numbers — points are for the league table only.
- **Data freshness:** the leaderboard always shows its `fetched_at`
  timestamp; stale caches are labelled, never silently served as live.

## Open questions for Phase 2

- Should emission *growth* (week-over-week delta) replace the absolute
  emission share, so the game rewards risers over incumbents?
- Salary cap value: tune after simulating drafts against real data.
- Tie-breakers: head-to-head weekly wins, then total emission.
