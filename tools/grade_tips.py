#!/usr/bin/env python3
"""Grade every tip and every poster/expert, starting from zero trust.

Reads  data/community-tips.json  (forum, club and store tips)
       data/expert-tips.json     (named captains)
       data/hotspot-rules.json   (the app's science)
Writes data/tip-grades.json

Run:   python3 -I tools/grade_tips.py            # write grades, print summary
       python3 -I tools/grade_tips.py --check    # exit 1 if data/tip-grades.json is out of date
       python3 -I tools/grade_tips.py --explain <tip_id>

Every tip starts at 0 points (grade F, don't use). Points come only from checks:
agreement with data/hotspot-rules.json, agency or peer-reviewed support, agreement
from independent posters or captains, and later the catch log. A poster's grade
(from their OTHER tips) carries into each of their tips. Full method and the
reasoning behind each number: docs/TIP-TRUST.md. Grades never change scoring.
"""
import re
import datetime
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
OUT = os.path.join(DATA, "tip-grades.json")
METHOD = "1.0"

# ---- the numbers (keep in step with docs/TIP-TRUST.md) ----
SCI_DEPTH_CORE, SCI_DEPTH_RANGE, SCI_DEPTH_OUT = 15, 8, -15
SCI_MONTH_GOOD, SCI_MONTH_SCARCE = 10, -10
SCI_TEMP_GOOD, SCI_TEMP_OUT = 10, -10
SCI_AUTO_CAP = 30
REVIEW_PTS = {"agrees": 15, "new_info": 0, "unchecked": 0, "differs": -5}
SUPPORT_PTS, SUPPORT_CAP = 25, 35          # agency / peer-reviewed / survey data, each with a URL
CATCHLOG_PTS, CATCHLOG_CAP = 5, 20         # per supporting logged catch, later
INDEP_PTS, INDEP_CAP = 12, 36              # each independent poster/captain who says the same (hand-linked)
AUTO_INDEP_PTS, AUTO_INDEP_CAP = 6, 18     # each independent poster whose numbers overlap (found by this tool)
CONTRA_PTS = -20                           # each independent contradiction
FIRST_HAND, SPECIFIC = 5, 5
TITLE_ONLY, STALE = -10, -10
STALE_YEARS = 10
REPLY_AGREE, REPLY_AGREE_CAP = 3, 9
REPLY_DISAGREE, REPLY_DISAGREE_CAP = -5, -15
COI = -5                                   # seller/sponsor talking about gear
POSTER_PRIOR = 3                           # zero-trust shrink: poster score = sum(other tips) / (n + 3)
POSTER_ID_BONUS = 5                        # identity known and public (accountable), never more
POSTER_CONFLICT = -10                      # each of their tips marked conflicts
WIN_PTS = 5                                # tip about the fish they won a tournament on, win checked in published results
CARRY = 0.25                               # share of the poster's grade added to each tip
USE_AT = 40
GRADES = [(80, "A"), (60, "B"), (40, "C"), (20, "D"), (0, "F")]
LABEL = {"A": "checked: strong", "B": "checked", "C": "checked: some support",
         "D": "unverified: one angler's report", "F": "don't use: not verified"}
GEAR_CATS = {"tackle", "rig", "bait"}


def grade_of(x):
    for cut, g in GRADES:
        if x >= cut:
            return g
    return "F"


def load(name):
    p = os.path.join(DATA, name)
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else None


def overlap(a_lo, a_hi, b_lo, b_hi):
    lo, hi = max(a_lo, b_lo), min(a_hi, b_hi)
    return hi >= lo, max(0.0, hi - lo)


def year_of(s):
    y = str(s or "")[:4]
    return int(y) if y.isdigit() else None


def collect():
    """Return unified posters, sources, tips with file tags."""
    posters, sources, tips = {}, {}, []
    com = load("community-tips.json") or {"posters": [], "sources": [], "tips": [], "communities": []}
    exp = load("expert-tips.json") or {"experts": [], "sources": [], "tips": []}
    for e in exp["experts"]:
        posters[e["id"]] = {"file": "expert", "id": e["id"], "name": e.get("name"),
                            "identity": e.get("identity_confidence"), "coi": None, "communities": [],
                            "won": {w["species"]: f"{w['event']} {w['year']}" for w in e.get("wins", [])}}
    for p in com["posters"]:
        if p["id"] in posters:
            continue
        posters[p["id"]] = {"file": "community", "id": p["id"], "name": p.get("name") or p.get("handle"),
                            "identity": p.get("identity_confidence") if p.get("name") or p.get("expert_id") else "low",
                            "coi": p.get("conflict_of_interest"), "communities": p.get("community_ids", []),
                            "same_as": p.get("expert_id")}
    for s in exp["sources"]:
        sources[s["id"]] = dict(s, file="expert")
    for s in com["sources"]:
        sources[s["id"]] = dict(s, file="community")
    for t in exp["tips"]:
        tips.append(dict(t, poster=t["expert_id"], file="expert"))
    for t in com["tips"]:
        tips.append(dict(t, poster=t["poster_id"], file="community"))
    return posters, sources, tips


def person(posters, pid):
    """A community poster who is a known captain counts as that captain (not independent)."""
    p = posters.get(pid) or {}
    return p.get("same_as") or pid


def independent(a, b, posters, sources):
    if person(posters, a["poster"]) == person(posters, b["poster"]):
        return False
    if set(a.get("source_ids", [])) & set(b.get("source_ids", [])):
        return False  # same article/thread quoting both: not independent
    ua = {norm_url(sources[s].get("url")) for s in a.get("source_ids", []) if s in sources} - {""}
    ub = {norm_url(sources[s].get("url")) for s in b.get("source_ids", []) if s in sources} - {""}
    if ua & ub:
        return False  # same page under two source ids (e.g. one article filed twice)
    return True


def norm_url(u):
    """Compare pages, not spellings: drop scheme, www., query (except a YouTube v= id), fragment and trailing slash."""
    u = re.sub(r"^https?://", "", str(u or "").strip().lower())
    u = re.sub(r"^www\.", "", u)
    vid = re.search(r"[?&]v=([\w-]+)", u) if u.startswith(("youtube.com/watch", "m.youtube.com/watch")) else None
    u = re.split(r"[?#]", u)[0]
    if vid:  # every YouTube video shares one path; the v= id is what tells them apart
        u += "?v=" + vid.group(1)
    return u.rstrip("/")


def science(t, species):
    """Automatic checks against data/hotspot-rules.json. Returns (points, reasons)."""
    best = None
    for sp in t.get("species", []):
        s = species.get(sp)
        if not s:
            continue
        pts, why = 0, []
        dep = t.get("depth_ft")
        sd = s.get("depth_ft") or {}
        if dep and dep.get("of", "bottom") == "bottom" and sd.get("min") is not None:
            lo = dep.get("min") if dep.get("min") is not None else dep.get("max")
            hi = dep.get("max") if dep.get("max") is not None else dep.get("min")
            if lo is not None:
                cmin, cmax = sd.get("opt_min", sd["min"]), sd.get("opt_max", sd.get("max") or 99999)
                rmax = sd.get("max") or 99999
                if lo >= cmin and hi <= cmax:
                    pts += SCI_DEPTH_CORE; why.append(f"depth {lo}-{hi} ft inside app core for {sp} ({cmin}-{cmax}) {SCI_DEPTH_CORE:+d}")
                elif overlap(lo, hi, sd["min"], rmax)[0]:
                    pts += SCI_DEPTH_RANGE; why.append(f"depth {lo}-{hi} ft inside app range for {sp} {SCI_DEPTH_RANGE:+d}")
                else:
                    pts += SCI_DEPTH_OUT; why.append(f"depth {lo}-{hi} ft outside app range for {sp} ({sd['min']}-{sd.get('max')}) {SCI_DEPTH_OUT:+d}")
        seas = s.get("season") or {}
        months = [m for m in t.get("months", []) if isinstance(m, int) and 1 <= m <= 12]
        regs = [r for r in t.get("regions", []) if seas.get(r)]
        if months and regs:
            vals = [seas[r][m - 1] for r in regs for m in months]
            if min(vals) < 0.25:
                pts += SCI_MONTH_SCARCE; why.append(f"names months the app says {sp} is scarce {SCI_MONTH_SCARCE:+d}")
            elif sum(vals) / len(vals) >= 0.5:
                pts += SCI_MONTH_GOOD; why.append(f"months match app season for {sp} {SCI_MONTH_GOOD:+d}")
        wt = t.get("water_temp_f")
        st = s.get("sst_f") or {}
        if wt and st.get("min") is not None and (wt.get("min") is not None or wt.get("max") is not None):
            lo = wt.get("min") if wt.get("min") is not None else wt["max"]
            hi = wt.get("max") if wt.get("max") is not None else wt["min"]
            if lo >= st.get("opt_min", st["min"]) - 2 and hi <= st.get("opt_max", st["max"]) + 2:
                pts += SCI_TEMP_GOOD; why.append(f"water temp {lo}-{hi} F fits app range for {sp} {SCI_TEMP_GOOD:+d}")
            elif hi < st["min"] or (st.get("max") and lo > st["max"]):
                pts += SCI_TEMP_OUT; why.append(f"water temp {lo}-{hi} F outside app range for {sp} {SCI_TEMP_OUT:+d}")
        if best is None or pts > best[0]:
            best = (pts, why)
    if not best:
        return 0, []
    return min(best[0], SCI_AUTO_CAP), best[1]


def numbers_agree(a, b):
    """Two tips about the same fish/area whose numbers line up (found automatically)."""
    if not set(a.get("species", [])) & set(b.get("species", [])):
        return None
    ra, rb = set(a.get("regions", [])), set(b.get("regions", []))
    if not (ra and rb and ra & rb):
        return None
    da, db = a.get("depth_ft"), b.get("depth_ft")
    if da and db and da.get("of", "bottom") == db.get("of", "bottom"):
        try:
            alo, ahi = da.get("min", da.get("max")), da.get("max", da.get("min"))
            blo, bhi = db.get("min", db.get("max")), db.get("max", db.get("min"))
            if None not in (alo, ahi, blo, bhi):
                ok, amt = overlap(alo, ahi, blo, bhi)
                small = max(1, min(ahi - alo, bhi - blo))
                if ok and (amt / small >= 0.5 or small == 1):
                    return "depth"
        except TypeError:
            pass
    ka, kb = a.get("troll_knots"), b.get("troll_knots")
    if ka and kb and None not in (ka.get("min"), ka.get("max"), kb.get("min"), kb.get("max")):
        if overlap(ka["min"], ka["max"], kb["min"], kb["max"])[0]:
            return "troll speed"
    if a.get("category") in ("timing",) and b.get("category") in ("timing",):
        ma, mb = set(a.get("months", [])), set(b.get("months", []))
        if ma and mb and len(ma & mb) >= max(1, min(len(ma), len(mb)) // 2):
            return "months"
    return None


def main():
    rules = load("hotspot-rules.json")
    species = {s["id"]: s for s in rules["species"]}
    posters, sources, tips = collect()
    byid = {t["id"]: t for t in tips}
    this_year = datetime.date.today().year

    own, reasons, forced = {}, {}, {}
    for t in tips:
        pts, why = science(t, species)
        rv = (t.get("review") or {}).get("status", "unchecked")
        if rv in ("conflicts", "retired"):
            forced[t["id"]] = f"review status {rv}"
        elif REVIEW_PTS.get(rv):
            pts += REVIEW_PTS[rv]; why.append(f"hand back-check: {rv} {REVIEW_PTS[rv]:+d}")
        v = t.get("verification") or {}
        sup = [x for x in v.get("science_support", []) if str(x.get("url", "")).startswith("https://")]
        if sup:
            add = min(SUPPORT_CAP, SUPPORT_PTS * len(sup)); pts += add
            why.append(f"{len(sup)} agency/peer-reviewed/survey source(s) agree {add:+d}")
        cl = v.get("catch_log") or {}
        if cl.get("supporting"):
            add = min(CATCHLOG_CAP, CATCHLOG_PTS * cl["supporting"]); pts += add
            why.append(f"{cl['supporting']} logged catch(es) agree {add:+d}")
        if cl.get("against"):
            pts -= CATCHLOG_PTS * cl["against"]; why.append(f"{cl['against']} logged catch(es) disagree {-CATCHLOG_PTS * cl['against']:+d}")
        # hand-linked agreement / contradiction (either direction counts)
        linked = set(v.get("supported_by", []))
        for o in tips:
            if t["id"] in ((o.get("verification") or {}).get("supported_by") or []):
                linked.add(o["id"])
        ind = {person(posters, byid[x]["poster"]) for x in linked if x in byid and independent(t, byid[x], posters, sources)}
        if ind:
            add = min(INDEP_CAP, INDEP_PTS * len(ind)); pts += add
            why.append(f"{len(ind)} independent poster(s)/captain(s) say the same {add:+d}")
        auto = set()
        for o in tips:
            if o is t or person(posters, o["poster"]) in ind or not independent(t, o, posters, sources):
                continue
            k = numbers_agree(t, o)
            if k:
                auto.add((person(posters, o["poster"]), k))
        auto_people = {p for p, _ in auto}
        if auto_people:
            add = min(AUTO_INDEP_CAP, AUTO_INDEP_PTS * len(auto_people)); pts += add
            why.append(f"{len(auto_people)} independent poster(s) give matching numbers ({', '.join(sorted({k for _, k in auto}))}) {add:+d}")
        contra = [c for c in v.get("contradicted_by", []) if c]
        if contra:
            pts += CONTRA_PTS * len(contra); why.append(f"{len(contra)} independent contradiction(s) {CONTRA_PTS * len(contra):+d}")
        # source quality
        srcs = [sources[s] for s in t.get("source_ids", []) if s in sources]
        if srcs and all(s.get("read") == "title_only" for s in srcs):
            pts += TITLE_ONLY; why.append(f"only a title was read {TITLE_ONLY:+d}")
        if t.get("evidence") == "first_hand":
            pts += FIRST_HAND; why.append(f"first-hand {FIRST_HAND:+d}")
        if t.get("depth_ft") or t.get("water_temp_f") or t.get("troll_knots") or (t.get("months") and t.get("regions")):
            pts += SPECIFIC; why.append(f"specific and checkable {SPECIFIC:+d}")
        yrs = [y for y in [year_of(t.get("report_date"))] + [year_of(s.get("date")) for s in srcs] if y]
        if yrs and t.get("category") in ("timing", "location", "depth") and this_year - max(yrs) >= STALE_YEARS:
            pts += STALE; why.append(f"timing/place info {this_year - max(yrs)} years old {STALE:+d}")
        ra, rd = t.get("replies_agree") or 0, t.get("replies_disagree") or 0
        if ra:
            add = min(REPLY_AGREE_CAP, REPLY_AGREE * ra); pts += add; why.append(f"{ra} reply(ies) agreed {add:+d}")
        if rd:
            add = max(REPLY_DISAGREE_CAP, REPLY_DISAGREE * rd); pts += add; why.append(f"{rd} reply(ies) pushed back {add:+d}")
        if (posters.get(t["poster"]) or {}).get("coi") and t.get("category") in GEAR_CATS:
            pts += COI; why.append(f"seller/sponsor talking about gear {COI:+d}")
        won = (posters.get(t["poster"]) or {}).get("won") or {}
        fish = next((x for x in t.get("species", []) if x in won), None)
        if fish:
            pts += WIN_PTS; why.append(f"won a tournament on this fish, checked ({won[fish]}) {WIN_PTS:+d}")
        own[t["id"]] = max(0, min(100, pts))
        reasons[t["id"]] = why

    by_poster = {}
    for t in tips:
        by_poster.setdefault(t["poster"], []).append(t)

    def poster_score(pid, leave_out=None):
        ts = [x for x in by_poster.get(pid, []) if x["id"] != leave_out]
        base = sum(own[x["id"]] for x in ts) / (len(ts) + POSTER_PRIOR) if ts else 0
        p = posters.get(pid) or {}
        if p.get("identity") == "high" and ts:
            base += POSTER_ID_BONUS
        base += POSTER_CONFLICT * sum(1 for x in ts if x["id"] in forced)
        return max(0.0, min(100.0, base))

    out_tips, out_posters = {}, {}
    for t in tips:
        ps = poster_score(t["poster"], leave_out=t["id"])
        carry = round(CARRY * ps, 1)
        final = max(0, min(100, round(own[t["id"]] + carry)))
        g = grade_of(final)
        why = list(reasons[t["id"]])
        if carry:
            why.append(f"poster's grade from their other tips carries {carry:+.1f}")
        use = final >= USE_AT and t["id"] not in forced
        if t["id"] in forced:
            g, why = "F", why + [f"blocked: {forced[t['id']]}"]
        out_tips[t["id"]] = {"file": t["file"], "poster": t["poster"], "own": own[t["id"]], "score": final,
                             "grade": g, "use": use, "label": LABEL[g] if not t["id"] in forced else "don't use: disputed",
                             "why": why}
    for pid, p in posters.items():
        ts = by_poster.get(pid, [])
        if not ts:
            continue
        s = round(poster_score(pid))
        out_posters[pid] = {"file": p["file"], "name": p.get("name"), "score": s, "grade": grade_of(s),
                            "tips": len(ts), "usable_tips": sum(1 for x in ts if out_tips[x["id"]]["use"])}

    res = {"method": METHOD, "doc": "docs/TIP-TRUST.md",
           "note": "Built by tools/grade_tips.py from data/community-tips.json and data/expert-tips.json. Do not edit by hand. Zero trust: 0 points until checked.",
           "use_at": USE_AT, "grades": {g: c for c, g in GRADES}, "labels": LABEL,
           "posters": dict(sorted(out_posters.items())), "tips": dict(sorted(out_tips.items()))}
    text = json.dumps(res, indent=1, ensure_ascii=False) + "\n"

    if "--explain" in sys.argv:
        tid = sys.argv[sys.argv.index("--explain") + 1]
        print(json.dumps(out_tips.get(tid), indent=1)); return
    if "--check" in sys.argv:
        cur = open(OUT, encoding="utf-8").read() if os.path.exists(OUT) else ""
        if cur != text:
            print("ERROR data/tip-grades.json is out of date: run python3 -I tools/grade_tips.py"); sys.exit(1)
        print("OK tip grades up to date"); return
    open(OUT, "w", encoding="utf-8").write(text)
    for f in ("community", "expert"):
        ts = [x for x in out_tips.values() if x["file"] == f]
        gc = {g: sum(1 for x in ts if x["grade"] == g) for _, g in GRADES}
        print(f"{f:9s} tips {len(ts):3d}  usable {sum(x['use'] for x in ts):3d}  " + " ".join(f"{g}:{n}" for g, n in gc.items()))
    ps = sorted(out_posters.items(), key=lambda kv: -kv[1]["score"])
    print("top posters:", ", ".join(f"{v['name']} {v['grade']}({v['score']})" for _, v in ps[:8]))
    print("wrote data/tip-grades.json")


if __name__ == "__main__":
    main()
