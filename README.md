# TAO Fantasy 🏈

**Fantasy sports where the athletes are Bittensor subnets.**

You draft 5 subnets under a salary cap. Your team scores every week on live
on-chain numbers — emission growth, dTAO price movement and validator health.
Top team at the end of the season takes the pot. Later phases add AI
commentary from Nineteen (subnet 19) and weekly seasons with a leaderboard.

Built for the **2026 Bittensor Global Hackathon** (HackQuest, Track 3: Build
with Subnets). Deadline 12 Jan 2027.

## The game in one paragraph

Every Bittensor subnet is an athlete: its **emission share** is its scoring
power, its **dTAO price** is its salary, and its **validator count** is its
fitness. You can't just pick the five biggest subnets, because the salary cap
forces trade-offs — a cheap, fast-rising subnet can outscore an expensive
star. Each week your team earns points from emission momentum, price movement
and validator health (see [SCORING.md](SCORING.md)), and the leaderboard
re-ranks on fresh on-chain data.

## Data — live, free, no keys

The fetcher pulls live indexed on-chain data from the **Taoswap API**
(`https://api.taoswap.org`, no key, no sign-up): every subnet's price,
emission, market cap, and per-subnet metagraphs for validator/miner counts.

Why not the Bittensor SDK directly? The SDK talks to chain nodes over
WebSocket, and on some networks (including the VM this was built on) every
`wss://` handshake to chain endpoints times out. The direct-chain path is
kept in `fetch_subnets.py --via-sdk` for machines with direct chain access.
Taoswap serves the same on-chain numbers, indexed — the game never touches
a paid API.

## Run it

```bash
# 1. Refresh the data cache (needs Python 3.9+, stdlib only — no deps)
python3 fetch_subnets.py

# 2. Serve the static frontend (any static server works)
python3 -m http.server 8000
# open http://localhost:8000
```

That's it — no build step, no backend, no keys. The page reads
`data/subnets.json` and renders the leaderboard.

## Project layout

```
fetch_subnets.py   live data fetcher (Taoswap API; --via-sdk for direct chain)
data/subnets.json  cached live snapshot (regenerate with the fetcher)
index.html         static frontend
app.js             leaderboard renderer + weekly score
SCORING.md         scoring design (salary cap, weekly points, anti-gaming)
```

## Status

- **Phase 1 (done):** live data pipeline, cached snapshot, leaderboard with
  weekly scores, scoring design.
- **Phase 2 (next):** draft UI (pick 5 under the salary cap), weekly
  seasons, team pages, AI commentary from Nineteen SN19, demo video, pitch.

## Licence

MIT.
