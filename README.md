# TAO Fantasy 🏈

**Fantasy sports where the athletes are Bittensor subnets.**

You draft 5 subnets under a salary cap. Your team scores every week on live
on-chain numbers — emission growth, dTAO price movement and validator health.
Top team at the end of the season takes the pot. Phase 2 added the draft and
weekly seasons. Phase 3 adds a keyless commentator under your team: it calls
your picks from the same live numbers that score them, generated locally in
the browser — no API key ever ships in this static site. A Nineteen (subnet
19) voice could replace those lines later behind a backend, without changing
the UI.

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

## The draft

Pick exactly 5 subnets under the **0.10 TAO salary cap** (salary = dTAO
price). The page shows a running salary total, blocks picks that would bust
the cap, and saves your team in `localStorage` so it survives reloads. The
team view shows each subnet's weekly score contribution, the team total, and
where the team's average score would rank on the leaderboard. One quirk the
cap creates on purpose: the #1 subnet (lium.io, 0.1067 TAO) costs more than
the whole cap, so nobody can draft it — value picks win leagues.

## Seasons

A season is 4 weekly rounds. Every Monday 00:00 UTC:

```bash
python3 fetch_subnets.py      # fresh numbers
python3 snapshot_season.py    # freeze the week into data/seasons/YYYY-MM-DD.json
```

The script numbers rounds in order (1st snapshot = season 1 week 1) and
maintains `data/seasons/index.json`, which the page reads for the seasons
table. One free transfer per week is the rule for now (see SCORING.md);
extra transfers cost 5 points — enforced on the honour system until a
backend exists, since the app is fully static.

## Project layout

```
fetch_subnets.py   live data fetcher (Taoswap API; --via-sdk for direct chain)
snapshot_season.py Monday snapshot: data/subnets.json -> data/seasons/YYYY-MM-DD.json
data/subnets.json  cached live snapshot (regenerate with the fetcher)
data/seasons/      weekly snapshots + index.json (season S1W1 started 2026-12-07)
index.html         static frontend
app.js             leaderboard + draft + team view + seasons rendering
game.js            pure draft/scoring logic (no DOM; unit-tested under Node)
SCORING.md         scoring design (salary cap, weekly points, anti-gaming)
```

## Status

- **Phase 1 (done):** live data pipeline, cached snapshot, leaderboard with
  weekly scores, scoring design.
- **Phase 2 (done):** draft UI (pick 5 under the salary cap, cap enforced,
  team saved in localStorage), team view with score contributions and
  average rank, weekly seasons via Monday snapshots. Verified: 17/17 Node
  unit tests on game.js + end-to-end draft flow in headless Chromium
  (5 picks, cap enforced, team survives reload — see draft-phone.png).
- **Phase 3 (commentator done, rest next):** keyless local commentator under
  the team view (star pick, value pick, weakest-link warning — deterministic
  lines from the live scoring numbers, no key, nothing leaves the device).
  Still next: demo video, pitch, HackQuest registration. An SN19-backed
  voice remains an optional later upgrade behind a backend.

## Licence

MIT.
