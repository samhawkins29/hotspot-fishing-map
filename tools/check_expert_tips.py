#!/usr/bin/env python3
"""Check data/expert-tips.json (captain and expert tips library).

Run:  python3 -I tools/check_expert_tips.py            # errors + back-check queue
      python3 -I tools/check_expert_tips.py --quiet    # errors only
      python3 -I tools/check_expert_tips.py --all      # also list every old source

Exit code 1 if the file breaks a rule (bad id, missing source, long quote,
regulation limits, bad enum). Warnings are the back-check queue: tips whose
depth or months disagree with data/hotspot-rules.json, unchecked tips, old
sources, and experts whose permission or owner review is still open.
See docs/EXPERT-TIPS.md for the process.
"""
import datetime
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TIPS = os.path.join(ROOT, "data", "expert-tips.json")
RULES = os.path.join(ROOT, "data", "hotspot-rules.json")
REGIONS = {"NE", "ECF", "SE", "KEYS", "SW", "BIGBEND", "PAN", "AL", "MS", "LA", "TX"}  # the last four: states the map does not cover yet, so the app hides them
LIMIT_WORDS = re.compile(r"\b(bag limit|size limit|slot limit|per person per day|minimum size|inches? (fork|total) length)\b", re.I)
OLD_YEARS = 5


def main():
    quiet = "--quiet" in sys.argv
    d = json.load(open(TIPS, encoding="utf-8"))
    rules = json.load(open(RULES, encoding="utf-8"))
    species = {s["id"]: s for s in rules["species"]}
    enums = d["enums"]
    errors, warns = [], []

    def err(m):
        errors.append(m)

    experts = {}
    for e in d["experts"]:
        if e["id"] in experts:
            err(f"duplicate expert id {e['id']}")
        experts[e["id"]] = e
        if e.get("city") not in enums["city"]:
            err(f"expert {e['id']}: bad city {e.get('city')}")
        for w in e.get("wins", []):
            if not (w.get("event") and isinstance(w.get("year"), int) and w.get("species") in species and str(w.get("url", "")).startswith("https://")):
                err(f"expert {e['id']}: a win needs an event, a year, a fish we have and a link to the result")
        p = (e.get("permission") or {}).get("status")
        if p not in enums["permission_status"]:
            err(f"expert {e['id']}: bad permission status {p}")
        if e.get("owner_review") and e.get("owner_review_status") != "done":
            warns.append(f"owner review open: {e['id']}: {e['owner_review'][:120]}")

    sources = {}
    old = []
    this_year = datetime.date.today().year
    for s in d["sources"]:
        if s["id"] in sources:
            err(f"duplicate source id {s['id']}")
        sources[s["id"]] = s
        if not str(s.get("url", "")).startswith("https://"):
            err(f"source {s['id']}: url must be https")
        if s.get("read") not in enums["source_read"]:
            err(f"source {s['id']}: bad read value {s.get('read')}")
        for x in s.get("expert_ids", []):
            if x not in experts:
                err(f"source {s['id']}: unknown expert {x}")
        y = str(s.get("date") or "")[:4]
        if y.isdigit() and this_year - int(y) >= OLD_YEARS:
            old.append(f"{s['id']} ({y})")

    seen = set()
    counts = {}
    for t in d["tips"]:
        tid = t.get("id")
        if tid in seen:
            err(f"duplicate tip id {tid}")
        seen.add(tid)
        if t.get("expert_id") not in experts:
            err(f"tip {tid}: unknown expert {t.get('expert_id')}")
        if not t.get("source_ids"):
            err(f"tip {tid}: no source")
        for sid in t.get("source_ids", []):
            if sid not in sources:
                err(f"tip {tid}: unknown source {sid}")
            elif sources[sid].get("read") == "title_only":
                warns.append(f"title-only source: tip {tid} relies on {sid}")
        for sp in t.get("species", []):
            if sp not in species:
                err(f"tip {tid}: unknown species {sp}")
        for r in t.get("regions", []):
            if r not in REGIONS:
                err(f"tip {tid}: unknown region {r}")
        for m in t.get("months", []):
            if not (isinstance(m, int) and 1 <= m <= 12):
                err(f"tip {tid}: bad month {m}")
        if t.get("category") not in enums["category"]:
            err(f"tip {tid}: bad category {t.get('category')}")
        if t.get("evidence") not in enums["evidence"]:
            err(f"tip {tid}: bad evidence {t.get('evidence')}")
        q = t.get("quote")
        if q and len(q.split()) > 20:
            err(f"tip {tid}: quote over 20 words")
        text = " ".join(str(t.get(k) or "") for k in ("summary", "claim", "quote"))
        if LIMIT_WORDS.search(text):
            err(f"tip {tid}: looks like a regulation limit; limits live only in data/fish-rules.json")
        rv = t.get("review") or {}
        st = rv.get("status")
        if st not in enums["review_status"]:
            err(f"tip {tid}: bad review status {st}")
        counts[st] = counts.get(st, 0) + 1
        if st in ("conflicts", "differs") and not rv.get("note"):
            err(f"tip {tid}: {st} needs a note")

        # automatic disagreement checks against the hot spot rules
        dep = t.get("depth_ft")
        for sp in t.get("species", []):
            s = species.get(sp)
            if not s:
                continue
            sd = s.get("depth_ft") or {}
            if dep and dep.get("of", "bottom") == "bottom" and sd.get("min") is not None:
                lo, hi = dep.get("min"), dep.get("max")
                if (hi is not None and hi < sd["min"]) or (lo is not None and sd.get("max") and lo > sd["max"]):
                    warns.append(f"depth outside app range: tip {tid} ({lo}-{hi} ft) vs {sp} {sd['min']}-{sd.get('max')} ft")
                elif (hi is not None and hi < sd.get("opt_min", -1)) or (lo is not None and sd.get("opt_max") and lo > sd["opt_max"]):
                    warns.append(f"depth outside app core: tip {tid} ({lo}-{hi} ft) vs {sp} core {sd.get('opt_min')}-{sd.get('opt_max')} ft")
            seas = s.get("season") or {}
            for r in t.get("regions", []):
                arr = seas.get(r)
                if not arr:
                    continue
                low = [m for m in t.get("months", []) if arr[m - 1] < 0.25]
                if low:
                    warns.append(f"months where app says {sp} is scarce in {r}: tip {tid} months {low}")
        if st == "unchecked" and t.get("category") in ("depth", "timing", "location"):
            warns.append(f"unchecked {t['category']} tip: {tid}")

    by_city = {}
    for e in experts.values():
        by_city.setdefault(e["city"], []).append(e["name"])

    for m in errors:
        print("ERROR", m)
    if not quiet:
        for m in warns:
            print("CHECK", m)
        if old:
            if "--all" in sys.argv:
                for o in old:
                    print("CHECK old source:", o)
            else:
                print(f"CHECK {len(old)} sources are {OLD_YEARS}+ years old (list with --all); re-check their timing and location tips first")
        print()
        print(f"{len(experts)} experts, {len(sources)} sources, {len(d['tips'])} tips")
        print("review status:", ", ".join(f"{k} {v}" for k, v in sorted(counts.items(), key=lambda kv: str(kv[0]))))
        for c in enums["city"]:
            names = by_city.get(c, [])
            print(f"  {c:24s} {len(names):2d}  {', '.join(sorted(names)) if names else '(none yet)'}")
    print("OK" if not errors else f"{len(errors)} error(s)")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
