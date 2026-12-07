#!/usr/bin/env python3
"""Snapshot the current subnet data as one weekly season round.

TAO Fantasy seasons run on Mondays: run this every Monday 00:00 UTC
(or after `python3 fetch_subnets.py`) to freeze the week's numbers.

    python3 snapshot_season.py [--date YYYY-MM-DD] [--force]

Writes:
    data/seasons/YYYY-MM-DD.json   full snapshot (copy of data/subnets.json
                                   plus season/week metadata)
    data/seasons/index.json        list of all snapshots, newest last

Season numbering is simple and deterministic: snapshots are numbered in
order (1st snapshot = season 1 week 1); a season is 4 weekly rounds, so
snapshot N is season ceil(N/4), week ((N-1) % 4) + 1. No backend, no
database — the static page reads index.json and lists the seasons.

The weekly score formula here mirrors game.js / SCORING.md (used only to
record the week's top subnet in index.json).
"""
from __future__ import annotations

import argparse
import datetime
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data" / "subnets.json"
SEASONS_DIR = ROOT / "data" / "seasons"
INDEX = SEASONS_DIR / "index.json"


def weekly_score(s: dict, max_emission: float) -> float:
    emission = 50 * ((s.get("emission_percent") or 0) / max_emission) if max_emission > 0 else 0
    mom = s.get("price_change_7d")
    mom = 0 if mom is None else mom
    momentum = 30 * min(1, max(0, (mom + 20) / 40))
    vals = s.get("validators")
    health = 10 if vals is None else 20 * min(1, vals / 16)
    return emission + momentum + health


def load_index() -> dict:
    if INDEX.exists():
        try:
            return json.loads(INDEX.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            pass
    return {"snapshots": []}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", default=None,
                    help="snapshot date YYYY-MM-DD (default: today, UTC)")
    ap.add_argument("--force", action="store_true",
                    help="overwrite an existing snapshot for this date")
    args = ap.parse_args()

    if not DATA.exists():
        print(f"no data cache: {DATA} — run python3 fetch_subnets.py first",
              file=sys.stderr)
        return 1

    date = args.date or datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")
    try:
        datetime.date.fromisoformat(date)
    except ValueError:
        print(f"bad --date {date!r}, want YYYY-MM-DD", file=sys.stderr)
        return 1

    SEASONS_DIR.mkdir(parents=True, exist_ok=True)
    out = SEASONS_DIR / f"{date}.json"
    if out.exists() and not args.force:
        print(f"snapshot {date} already exists — use --force to overwrite",
              file=sys.stderr)
        return 1

    payload = json.loads(DATA.read_text(encoding="utf-8"))
    subs = [s for s in payload.get("subnets", []) if s.get("netuid") != 0]
    max_emission = max((s.get("emission_percent") or 0) for s in subs) if subs else 0
    scored = sorted(subs, key=lambda s: weekly_score(s, max_emission), reverse=True)
    top = scored[0] if scored else None

    index = load_index()
    snaps = index["snapshots"]
    existing = [s for s in snaps if s["date"] == date]
    if existing and not args.force:
        print(f"snapshot {date} already in index — use --force", file=sys.stderr)
        return 1
    snaps = [s for s in snaps if s["date"] != date]
    n = len(snaps) + 1
    season = (n - 1) // 4 + 1
    week = (n - 1) % 4 + 1

    payload["snapshot_date"] = date
    payload["season"] = f"S{season}"
    payload["week"] = week
    out.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    snaps.append({
        "date": date,
        "season": f"S{season}",
        "week": week,
        "subnet_count": len(subs),
        "top_subnet": f"{top.get('name')} #{top.get('netuid')}" if top else None,
        "file": f"{date}.json",
    })
    snaps.sort(key=lambda s: s["date"])
    index["snapshots"] = snaps
    INDEX.write_text(json.dumps(index, indent=2), encoding="utf-8")

    print(f"snapshot {date}: season S{season} week {week}, {len(subs)} subnets, "
          f"top {snaps[-1]['top_subnet']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
