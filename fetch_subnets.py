#!/usr/bin/env python3
"""Fetch live Bittensor subnet data and cache it for the TAO Fantasy app.

Data source (primary): Taoswap API — https://api.taoswap.org
  * No API key, no account, no sign-up. Plain GET, JSON.
  * It serves live indexed on-chain data (the same data taoswap.org shows):
    - GET /v2/subnets/        -> every subnet: price, emission, market cap, ...
    - GET /metagraph/{netuid}/ -> every neuron: role (miner/validator/owner), stake, emission
  * Rate limits are generous (600/min general, 300/min for heavy lists).

Why not the bittensor SDK directly?
  The SDK talks to chain nodes over WebSocket (wss://...). From some
  networks (including this VM's egress proxy) those handshakes time out:
  `RpcConnectionError: no response during the WebSocket handshake ... after 10s`
  on every tested endpoint (lite.sub.latent.to, entrypoint-finney.opentensor.ai,
  finney.opentensor.ai, sub.latent.to, finney.api.onfinality.io), and HTTPS
  JSON-RPC POSTs to the same hosts also time out. If you run this fetcher on
  a machine with direct chain access, `fetch_via_sdk()` below is the
  direct-chain path (bittensor SDK 11.x, `bt.subtensor(network="finney")`).

Usage:
    python3 fetch_subnets.py [--top N] [--out data/subnets.json]
Writes a JSON cache: {"fetched_at": <ISO UTC>, "source": ..., "subnets": [...]}
Each subnet row: netuid, name, symbol, price (TAO per alpha), emission_percent,
emission_value, price_change_7d, market_cap_tao, active_miners, validators,
miners, neurons, holders, tempo.
"""
from __future__ import annotations

import argparse
import datetime
import json
import sys
import urllib.request

API_BASE = "https://api.taoswap.org"
METAGRAPH_TOP_N = 30  # fetch neuron counts only for the top N by market cap


def _get(path: str, timeout: int = 30):
    req = urllib.request.Request(
        API_BASE + path, headers={"User-Agent": "tao-fantasy-fetcher/0.1"}
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.load(resp)


def fetch_via_taoswap(top_metagraph: int = METAGRAPH_TOP_N) -> list[dict]:
    data = _get("/v2/subnets/")
    rows = data["results"]
    # Root (netuid 0) is not a playable subnet; keep real subnets only.
    rows = [r for r in rows if r.get("id") not in (None, 0)]
    rows.sort(key=lambda r: (r.get("market_cap") or 0), reverse=True)

    out: list[dict] = []
    for r in rows:
        out.append(
            {
                "netuid": r["id"],
                "name": r.get("name"),
                "symbol": r.get("symbol"),
                "price": r.get("price"),  # TAO per alpha
                "emission_percent": r.get("emission_percent"),
                "emission_value": r.get("emission_value"),
                "price_change_7d": r.get("price_evolution_d_7"),
                "price_change_24h": r.get("price_evolution_h_24"),
                "emission_change_30d": r.get("emission_evolution_d_30"),
                "market_cap_tao": r.get("market_cap"),
                "active_miners": r.get("active_miners"),
                "holders": r.get("holders_count"),
                "tempo": r.get("tempo"),
                "validators": None,
                "miners": None,
                "neurons": None,
            }
        )

    # Validator/miner counts come from the metagraph endpoint. It is one
    # request per subnet, so only do it for the top N by market cap.
    for row in out[:top_metagraph]:
        try:
            mg = _get(f"/metagraph/{row['netuid']}/")
            if isinstance(mg, dict):
                neurons = mg.get("neurons") or mg.get("results") or []
            else:
                neurons = mg
            vals = sum(1 for n in neurons if n.get("is_validator"))
            mins = sum(1 for n in neurons if not n.get("is_validator") and not n.get("is_owner"))
            row["validators"] = vals
            row["miners"] = mins
            row["neurons"] = len(neurons)
        except Exception as exc:  # noqa: BLE001 - one bad subnet must not kill the fetch
            print(f"metagraph netuid {row['netuid']} failed: {exc}", file=sys.stderr)
    return out


def fetch_via_sdk() -> list[dict]:
    """Direct-chain path using the bittensor SDK. Only works where the
    machine can open WebSockets to chain endpoints (not this VM's proxy)."""
    import bittensor as bt  # noqa: PLC0415

    st = bt.subtensor(network="finney")
    rows: list[dict] = []
    for s in st.subnets():
        if s.netuid == 0:
            continue
        rows.append(
            {
                "netuid": s.netuid,
                "name": getattr(s, "name", None),
                "price": float(s.price.tao) if hasattr(s.price, "tao") else float(s.price),
                "emission_percent": None,
                "emission_value": float(s.emission) if s.emission is not None else None,
                "price_change_7d": None,
                "price_change_24h": None,
                "emission_change_30d": None,
                "market_cap_tao": None,
                "active_miners": None,
                "holders": None,
                "tempo": None,
                "validators": None,
                "miners": None,
                "neurons": None,
            }
        )
    return rows


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--top", type=int, default=METAGRAPH_TOP_N,
                    help="metagraph fetch for top N by market cap (default 30)")
    ap.add_argument("--out", default="data/subnets.json")
    ap.add_argument("--via-sdk", action="store_true",
                    help="use the bittensor SDK (direct chain) instead of Taoswap")
    args = ap.parse_args()

    if args.via_sdk:
        subnets = fetch_via_sdk()
        source = "bittensor-sdk:finney"
    else:
        subnets = fetch_via_taoswap(top_metagraph=args.top)
        source = "api.taoswap.org/v2/subnets (+ metagraph)"

    payload = {
        "fetched_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "source": source,
        "subnet_count": len(subnets),
        "subnets": subnets,
    }
    with open(args.out, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2)
    print(f"wrote {args.out}: {len(subnets)} subnets via {source}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
