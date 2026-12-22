#!/usr/bin/env python3
"""Today's price checklist, for the daily price task.

Run it right after `dotnet run --project pipeline/ShoeRank.Cli` (it reads the freshly
generated site/data.js, so eligibility is exactly what the pipeline decided: computed
trail exclusions such as carbon plates included). Prints one line per shoe to price:

    <catalogue id>  <road|trail>  <why>

Every eligible road shoe is checked daily. Trail shoes are checked daily when they're in
a trail top 5, one of the owner's picks (`favourite`), or not lab-tested yet; the rest
rotate, a third a day, so each is priced at least every three days.

Usage: python3 scripts/price-checklist.py [YYYY-MM-DD]   (default: today, Europe/London)
"""
import json
import sys
from datetime import date, datetime
from zoneinfo import ZoneInfo

ROTATION = 3


def load(path="site/data.js"):
    s = open(path, encoding="utf-8").read()
    return json.loads(s[s.index("{"):s.rindex("}") + 1])


def checklist(d, day):
    eligible = {k: v for k, v in d["shoes"].items() if not v["excluded"] and not v["shoe"].get("supersededBy")}
    top = {e["shoe"] for c in d["categories"] if c["discipline"] == "trail" for e in c["ranking"][:d["chartSize"]]}
    out = []
    rest = []
    for k, v in sorted(eligible.items()):
        s = v["shoe"]
        if s["discipline"] == "road":
            out.append((k, "road", "road chart"))
        elif s.get("untested"):
            out.append((k, "trail", "not lab-tested yet"))
        elif s.get("favourite"):
            out.append((k, "trail", "owner's pick"))
        elif k in top:
            out.append((k, "trail", "trail top 5"))
        else:
            rest.append(k)
    slot = day.toordinal() % ROTATION
    out += [(k, "trail", f"rotation {slot + 1}/{ROTATION}") for i, k in enumerate(rest) if i % ROTATION == slot]
    return out


if __name__ == "__main__":
    day = date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1 else datetime.now(ZoneInfo("Europe/London")).date()
    rows = checklist(load(), day)
    for k, disc, why in rows:
        print(f"{k}\t{disc}\t{why}")
    print(f"# {len(rows)} shoes for {day}", file=sys.stderr)
