#!/usr/bin/env python3
"""Check data/community-tips.json (forum, club and store tips) and data/tip-grades.json.

Run:  python3 -I tools/check_community_tips.py          # errors + back-check queue
      python3 -I tools/check_community_tips.py --quiet  # errors only

Exit 1 if a rule is broken: bad ids or enums, missing or non-https source, a tip
from a blocked site, a long quote, regulation limits, coordinates, a link to a
tip that doesn't exist, or tip grades that are out of date.
Method: docs/TIP-TRUST.md. Captain tips are checked by tools/check_expert_tips.py.
"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
REGIONS = {"NE", "ECF", "SE", "KEYS", "SW", "BIGBEND", "PAN"}
CATS = {"tackle", "rig", "bait", "depth", "location", "timing", "technique", "fight", "release", "safety", "boat_handling"}
CITIES = {"jacksonville", "st_augustine", "daytona_ponce", "space_coast", "stuart_treasure_coast", "palm_beach",
          "fort_lauderdale_miami", "keys", "naples_fort_myers", "tampa_bay", "big_bend", "panhandle", "statewide",
          "outside_fl", "unknown"}
REVIEW = {"unchecked", "agrees", "differs", "conflicts", "new_info", "retired"}
LIMIT_WORDS = re.compile(r"\b(bag limit|size limit|slot limit|per person per day|minimum size|inches? (fork|total) length)\b", re.I)
COORDS = re.compile(r"\b\d{2}\s*[°º]\s*\d{1,2}(\.\d+)?\s*'|\b(2[4-9]|3[01])\.\d{3,}\s*,?\s*-?(8[0-7])\.\d{3,}")
ID = re.compile(r"^[a-z0-9_]+$")


def main():
    quiet = "--quiet" in sys.argv
    d = json.load(open(os.path.join(DATA, "community-tips.json"), encoding="utf-8"))
    rules = json.load(open(os.path.join(DATA, "hotspot-rules.json"), encoding="utf-8"))
    expert = json.load(open(os.path.join(DATA, "expert-tips.json"), encoding="utf-8"))
    species = {s["id"] for s in rules["species"]}
    en = d["enums"]
    errors, warns = [], []
    err = errors.append

    comms = {}
    for c in d["communities"]:
        if c["id"] in comms or not ID.match(c["id"]):
            err(f"community {c['id']}: duplicate or bad id")
        comms[c["id"]] = c
        if c.get("kind") not in en["community_kind"]:
            err(f"community {c['id']}: bad kind {c.get('kind')}")
        if c.get("access") not in en["access"]:
            err(f"community {c['id']}: bad access {c.get('access')}")
        if not c.get("terms_note"):
            err(f"community {c['id']}: needs terms_note (what robots.txt and the terms say)")

    expert_ids = {e["id"] for e in expert["experts"]}
    posters = {}
    for p in d["posters"]:
        if p["id"] in posters or not ID.match(p["id"]):
            err(f"poster {p['id']}: duplicate or bad id")
        posters[p["id"]] = p
        if p.get("kind") not in en["poster_kind"]:
            err(f"poster {p['id']}: bad kind {p.get('kind')}")
        if p.get("city") not in CITIES:
            err(f"poster {p['id']}: bad city {p.get('city')}")
        for c in p.get("community_ids", []):
            if c not in comms:
                err(f"poster {p['id']}: unknown community {c}")
        if p.get("expert_id") and p["expert_id"] not in expert_ids:
            err(f"poster {p['id']}: expert_id {p['expert_id']} not in data/expert-tips.json")

    sources = {}
    for s in d["sources"]:
        if s["id"] in sources:
            err(f"duplicate source id {s['id']}")
        sources[s["id"]] = s
        u = str(s.get("url", ""))
        if u.startswith("http://"):
            warns.append(f"source {s['id']}: plain http link (site has no https copy we could confirm)")
        elif not u.startswith("https://"):
            err(f"source {s['id']}: url must be a web link")
        if s.get("type") not in en["source_type"]:
            err(f"source {s['id']}: bad type {s.get('type')}")
        if s.get("read") not in ("full", "summary", "title_only"):
            err(f"source {s['id']}: bad read {s.get('read')}")
        c = comms.get(s.get("community_id"))
        if not c:
            err(f"source {s['id']}: unknown community {s.get('community_id')}")
        for x in s.get("poster_ids", []):
            if x not in posters:
                err(f"source {s['id']}: unknown poster {x}")

    all_tips = {t["id"] for t in d["tips"]} | {t["id"] for t in expert["tips"]}
    seen, counts = set(), {}
    for t in d["tips"]:
        tid = t.get("id")
        if tid in seen or not ID.match(str(tid)):
            err(f"tip {tid}: duplicate or bad id")
        seen.add(tid)
        if t.get("poster_id") not in posters:
            err(f"tip {tid}: unknown poster {t.get('poster_id')}")
        if not t.get("source_ids"):
            err(f"tip {tid}: no source")
        for sid in t.get("source_ids", []):
            s = sources.get(sid)
            if not s:
                err(f"tip {tid}: unknown source {sid}")
            elif comms.get(s.get("community_id"), {}).get("access") == "blocked":
                err(f"tip {tid}: source {sid} is on a blocked site; tips from blocked sites are not allowed")
        for sp in t.get("species", []):
            if sp not in species:
                err(f"tip {tid}: unknown species {sp}")
        for r in t.get("regions", []):
            if r not in REGIONS:
                err(f"tip {tid}: unknown region {r}")
        for m in t.get("months", []):
            if not (isinstance(m, int) and 1 <= m <= 12):
                err(f"tip {tid}: bad month {m}")
        if t.get("category") not in CATS:
            err(f"tip {tid}: bad category {t.get('category')}")
        if t.get("evidence") not in ("first_hand", "reported"):
            err(f"tip {tid}: bad evidence {t.get('evidence')}")
        q = t.get("quote")
        if q and len(q.split()) > 20:
            err(f"tip {tid}: quote over 20 words")
        text = " ".join(str(t.get(k) or "") for k in ("summary", "claim", "quote", "where_note"))
        if LIMIT_WORDS.search(text):
            err(f"tip {tid}: looks like a regulation limit; limits live only in data/fish-rules.json")
        if COORDS.search(text):
            err(f"tip {tid}: looks like coordinates; never store spot numbers")
        rv = t.get("review") or {}
        st = rv.get("status")
        if st not in REVIEW:
            err(f"tip {tid}: bad review status {st}")
        counts[st] = counts.get(st, 0) + 1
        if st in ("differs", "conflicts") and not rv.get("note"):
            err(f"tip {tid}: {st} needs a note")
        v = t.get("verification")
        if not isinstance(v, dict):
            err(f"tip {tid}: needs a verification block")
            continue
        for x in v.get("supported_by", []):
            if x not in all_tips or x == tid:
                err(f"tip {tid}: supported_by {x} is not another tip")
        for x in v.get("science_support", []):
            if x.get("kind") not in en["support_kind"] or not str(x.get("url", "")).startswith("https://"):
                err(f"tip {tid}: science_support needs kind in {en['support_kind']} and an https url")
        if st == "unchecked":
            warns.append(f"unchecked tip: {tid}")

    r = subprocess.run([sys.executable, "-I", os.path.join(ROOT, "tools", "grade_tips.py"), "--check"],
                       capture_output=True, text=True)
    if r.returncode:
        err(r.stdout.strip() or r.stderr.strip())

    for m in errors:
        print("ERROR", m)
    if not quiet:
        for m in warns:
            print("CHECK", m)
        g = json.load(open(os.path.join(DATA, "tip-grades.json"), encoding="utf-8"))
        ct = [x for x in g["tips"].values() if x["file"] == "community"]
        print()
        print(f"{len(comms)} communities ({sum(c['access'] == 'blocked' for c in comms.values())} blocked), "
              f"{len(posters)} posters, {len(sources)} sources, {len(d['tips'])} tips, {sum(x['use'] for x in ct)} usable")
        print("review status:", ", ".join(f"{k} {v}" for k, v in sorted(counts.items(), key=lambda kv: str(kv[0]))))
    print("OK" if not errors else f"{len(errors)} error(s)")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
