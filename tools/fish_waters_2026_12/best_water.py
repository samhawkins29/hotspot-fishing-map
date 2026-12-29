#!/usr/bin/env python3
"""Builds data/fish-best-water.json: where boats really catch each fish in each area (bay, within state waters, or past them),
and which fish have good enough evidence for the app to say "you're looking in the wrong water".

Source: NOAA's angler interviews (MRIP), 2015-2025, cleaned by tools/angler_survey_2026_12/build.py, and the depths in
data/hotspot-rules.json that have a graded source. Rule: docs/SCORING.md, "Wrong water for this fish".
Run: python3 -I tools/fish_waters_2026_12/best_water.py FOLDER     (FOLDER holds trips.csv.gz and catches.csv.gz; needs scipy)
"""
import collections
import json
import os
import sys

from scipy.stats import fisher_exact

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build import DATA, KEEP, RULES, UNHEARD  # noqa: E402
from offshore import SPLIT, rows, survey_names  # noqa: E402

AREAS = ["NE", "ECF", "SE", "KEYS", "SW", "BIGBEND", "PAN"]
JOIN = {"NE": "ECF", "ECF": "NE"}   # the same wide shelf: counted together where one alone is too thin
# Our cut-offs, not NOAA's. Boats on the better side catch it at least 5 times as often, in the earlier and the later years
# both (2.5 times), and chance alone would do that less than 1 time in 1,000.
MIN_TRIPS, MIN_CAUGHT, TIMES, TIMES_HALF, CHANCE = 300, 15, 5, 2.5, 0.001
MIN_AFTER, MIN_AFTER_ALL, AFTER_SHARE = 15, 5, 0.6     # boats that went for the fish on the poor side: with this many, doing this well next to the good side, no message
MAX_NETTED = 0.05                    # caught in this share of NOAA's trawl hauls past state waters: it lives there, so its score is left alone
NETS_LIKE = {"ECF": "NE"}           # no hauls there, so go by the same coast to the north
NETS_TO_FT = {"NE": 40, "ECF": 40}
#            # every haul off northeast Florida was in under 40 ft, so nets speak for that strip only: hold the score past it
MIN_DEPTH_TRUST = 0.7               # source grade a depth needs before the app calls water too shallow or too deep
# The interviews know a fish is out of place, but not why: people dive for these, or the name covers several fish
# a run can bring a fish to the other side for part of the year: no message in months when boats on that side did at least this share as well
MIN_MONTH = 30                      # boats asked on each side before a single month counts on its own
ALSO_SHARE = 0.7                    # the same for areas held only because their neighbors are
RUN_SHARE, RUN_CAUGHT = 0.4, 2      # over three months in a row, with this many caught there
QUIET = {"hogfish": "speared more than hooked", "striped_mullet": "hardly takes a hook"}

# What the counts can't say, by hand: water between two bottom depths (ft), where and when, one line, and the sources behind it
# (ids from source-reviews.json, or tip:id from the tip libraries, graded A to C). read: when someone last opened them.
NOTES = {
    "wahoo": [
        {"areas": ["NE"], "months": [11, 12, 1, 2, 3], "depth": [100, 160], "ok": 1,
         "text": "You're inside the ledge. In winter that can be right for wahoo.",
         "more": "Three local captains put the November to March bite in about 100 to 130 ft, around bait and live bottom. One of them won two wahoo tournaments in about 130 ft, some 15 miles inside the ledge. A 2008 Jacksonville club newsletter puts wahoo on the ledge itself, in 200 to 500 ft.",
         "src": ["tip:rob_rowe_pod_wahoo_130_ft_live_bottom", "tip:frank_vining_pod_wahoo_inshore_of_ledge_120_130", "tip:paul_dozier_pod_wahoo_winter_100_125_ft", "tip:josfc_club_wahoo_ledge_depth_temp"], "read": "2026-12-25"},
        {"areas": ["NE"], "months": [4, 5, 6, 7, 8, 9, 10], "depth": [0, 160],
         "text": "You're inside the ledge. The ledge, in about 200 to 500 ft, is the usual wahoo water.",
         "more": "That is from a 2008 Jacksonville club newsletter. The captains who do well closer in, in 100 to 130 ft, talk about November to March. One starts in about 120 ft and works out to the ledge, and gives no season.",
         "src": ["tip:josfc_club_wahoo_ledge_depth_temp", "tip:paul_dozier_pod_wahoo_winter_100_125_ft", "tip:steve_grant_yt_wahoo_start_short_of_ledge"], "read": "2026-12-25"},
        {"areas": ["NE"], "months": [11, 12, 1, 2, 3], "depth": [0, 99],
         "text": "Too shallow for a good shot at wahoo. The winter bite starts at about 100 ft.",
         "more": "Local captains put the winter bite in about 100 to 130 ft, and a 2008 Jacksonville club newsletter puts wahoo on the ledge, in 200 to 500 ft.",
         "src": ["tip:paul_dozier_pod_wahoo_winter_100_125_ft", "tip:frank_vining_pod_wahoo_inshore_of_ledge_120_130", "tip:josfc_club_wahoo_ledge_depth_temp"], "read": "2026-12-25"},
    ],
    "cobia": [
        {"areas": AREAS, "depth": [600, 99999],
         "text": "Too deep for cobia. They are rarely caught out in the blue water.",
         "more": "NOAA observers watched longline boats fish 834 times in more than 600 ft of water off Florida. Two of those caught a cobia. Those boats were after swordfish and tuna.",
         "src": ["noaa_observer_log"], "read": "2026-12-25"},
    ],
}


def side(near, off):
    """'off' or 'near' when boats clearly catch it on that side of the state line, else None. near, off: [[caught, trips] early, late]."""
    total = lambda x: (x[0][0] + x[1][0], x[0][1] + x[1][1])
    (a, n), (b, m) = total(near), total(off)
    if min(n, m) < MIN_TRIPS or max(a, b) < MIN_CAUGHT or fisher_exact([[a, n - a], [b, m - b]])[1] >= CHANCE:
        return None
    rate = lambda c, t: (c + 0.5) / t
    times = lambda x, y: rate(*x) / rate(*y)
    for name, good, bad in (("off", off, near), ("near", near, off)):
        if times(total(good), total(bad)) >= TIMES and all(times(good[h], bad[h]) >= TIMES_HALF for h in (0, 1)):
            return name
    return None


def run_months(caught, n, g, best, share=RUN_SHARE):
    """Months when the other side of the line does well too, or has too few trips to say (under 100 in three months)."""
    other, out = "near" if best == "off" else "off", []
    for m in range(1, 13):
        three = [(m + k - 2) % 12 + 1 for k in range(3)]
        c = {w: sum(caught[g, w, x] for x in three) for w in ("near", "off")}
        t = {w: sum(n[g, w, x] for x in three) for w in ("near", "off")}
        if t[other] < 100 and g in JOIN:   # few boats asked: count the neighbor in
            for w in ("near", "off"):
                c[w] += sum(caught[JOIN[g], w, x] for x in three)
                t[w] += sum(n[JOIN[g], w, x] for x in three)
        if t[other] < 100 or (c[other] >= RUN_CAUGHT and c[other] * t[best] >= share * c[best] * t[other]):
            out.append(m)
        elif min(n[g, other, m], n[g, best, m]) >= MIN_MONTH and caught[g, other, m] >= RUN_CAUGHT and caught[g, other, m] * n[g, best, m] >= share * caught[g, best, m] * n[g, other, m]:
            out.append(m)   # one good month counts too
    return out


def boats(folder):
    """The interviews as boats: people off one boat are asked one after the other, so interviews in a row at the same dock and day, with
    the same water and hours fished, count once. A few separate boats get merged. -> interview id: boat, and boat: (row, fish it went for)."""
    of, boat, last = {}, {}, None
    for r in sorted((r for r in rows(os.path.join(folder, "trips.csv.gz")) if r["water"] != "inland"), key=lambda r: r["ID_CODE"]):
        key, seq = (r["ID_CODE"][:-3], r["MODE_FX"], r["AREA_X"], r["HRSF"], r["INTSITE"]), int(r["ID_CODE"][-3:])
        if not last or last[0] != key or seq - last[1] > 2:
            name = r["ID_CODE"]
            boat[name] = (r, set())
        of[r["ID_CODE"]] = name
        boat[name][1].update(x for x in (r["PRIM1_COMMON"], r["PRIM2_COMMON"]) if x)
        last = (key, seq)
    return of, boat


def sought(fish, caught, boat, g, best, least=MIN_AFTER):
    """g: one or more areas. Do boats that went for this fish on the poor side do about as well as those on the good side? Then the count above says who fishes where, not where the fish is."""
    n, c = collections.Counter(), collections.Counter()
    for b, (r, after) in boat.items():
        if r["region"] in g and fish in after:
            n[r["water"]] += 1
            c[r["water"]] += b in caught
    poor = "near" if best == "off" else "off"
    return n[poor] >= least and n[best] >= least and c[poor] * n[best] >= AFTER_SHARE * c[best] * n[poor]


def main(folder):
    of, boat = boats(folder)
    trips, n, month, by_month = {}, collections.Counter(), {}, collections.Counter()
    for b, (r, _) in boat.items():
        trips[b] = k = (r["region"], r["water"], int(int(r["YEAR"]) > SPLIT))
        n[k] += 1
        month[b] = m = (r["region"], r["water"], int(r["month"]))
        by_month[m] += 1
    by_name = collections.defaultdict(set)
    for r in rows(os.path.join(folder, "catches.csv.gz")):
        if r["ID_CODE"] in of:
            by_name[r["COMMON"]].add(of[r["ID_CODE"]])
    with open(RULES, encoding="utf-8") as f:
        species = json.load(f)["species"]
    with open(os.path.join(DATA, "source-grades.json"), encoding="utf-8") as f:
        trust = json.load(f)["trust"]
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "offshore.json"), encoding="utf-8") as f:
        trawl = json.load(f)
    out, tally = {}, collections.Counter()
    for s in species:
        fid = s["id"]
        caught = collections.Counter(trips[i] for i in by_name.get(survey_names(fid)[0], ()))
        monthly = collections.Counter(month[i] for i in by_name.get(survey_names(fid)[0], ()))
        cell = lambda g, w: [[caught[g, w, h], n[g, w, h]] for h in (0, 1)]
        areas, also = {}, {}
        if fid not in QUIET and fid not in KEEP and not any(u in fid for u in UNHEARD):
            for g in AREAS:
                near, off, joined = cell(g, "near"), cell(g, "off"), False
                call = side(near, off)
                if not call and g in JOIN and sum(caught[g, w, h] for w in ("near", "off") for h in (0, 1)) >= MIN_CAUGHT:
                    # thin on its own: count the neighbor in, as long as this area leans the same way
                    both = [[[x[h][i] + y[h][i] for i in (0, 1)] for h in (0, 1)] for x, y in ((near, cell(JOIN[g], "near")), (off, cell(JOIN[g], "off")))]
                    call = side(*both)
                    rate = lambda x: sum(c for c, _ in x) / sum(t for _, t in x)
                    if call and (rate(off) > 3 * rate(near) if call == "off" else rate(near) > 3 * rate(off)):
                        joined = True
                    else:
                        call = None
                if call == "near" and sought(survey_names(fid)[0], by_name.get(survey_names(fid)[0], set()), boat, AREAS, call, MIN_AFTER_ALL):
                    # so few boats go for these far out that one area can't show it: take all of Florida together
                    print("boats after it do as well far out, all of Florida together:", fid, g)
                    call = None
                if call and sought(survey_names(fid)[0], by_name.get(survey_names(fid)[0], set()), boat, [g], call):
                    print("boats after it do as well on the poor side:", fid, g)
                    call = None
                if call:
                    flat = lambda x: [x[0][0] + x[1][0], x[0][1] + x[1][1]]
                    skip = run_months(monthly, by_month, g, call)
                    areas[g] = {"best": call, "near": flat(near), "off": flat(off), **({"with": JOIN[g]} if joined else {}), **({"not_in": skip} if skip else {})}
                    # the score: past the line, a fish boats catch close in is "fair" at best (rareOut in js/hotspot-engine.js)
                    t = NETS_LIKE.get(g, g)
                    netted, hauls = trawl["netted"].get(fid, {}).get(t, 0), trawl["hauls"].get(t, 0)
                    lives = netted >= MAX_NETTED * max(hauls, 1)
                    if call == "near" and (not lives or g in NETS_TO_FT):
                        areas[g]["fair"] = NETS_TO_FT[g] if lives else 1
        # held in some areas: the ones beside them that lean the same way, only less, are held too, so the map has no odd steps
        for g in AREAS:
            near, off = [sum(x) for x in zip(*cell(g, "near"))], [sum(x) for x in zip(*cell(g, "off"))]
            netted = trawl["netted"].get(fid, {}).get(g, 0)
            if g not in areas and sum(1 for a in areas.values() if a.get("fair")) >= 2 and all(a["best"] == "near" for a in areas.values()) \
                    and near[0] >= MIN_CAUGHT and near[0] / near[1] >= TIMES_HALF * (off[0] + 0.5) / off[1] and netted < MAX_NETTED * max(trawl["hauls"].get(g, 0), 1) \
                    and all(cell(g, "near")[h][0] / cell(g, "near")[h][1] >= 1.5 * (cell(g, "off")[h][0] + 0.5) / cell(g, "off")[h][1] for h in (0, 1)) \
                    and not sought(survey_names(fid)[0], by_name.get(survey_names(fid)[0], set()), boat, [g], "near"):
                skip = run_months(monthly, by_month, g, "near", ALSO_SHARE)
                also[g] = {"near": near, "off": off, "fair": 1, **({"not_in": skip} if skip else {})}
        # bay fish: channels, passes and flats differ too much for one depth. Sharks: their depths mostly come from nursery studies of young ones, so they don't tell where a grown one is wrong
        depth = trust.get(fid, {}).get("depth", 0) >= MIN_DEPTH_TRUST and "inshore" not in s.get("zones", []) \
            and "shark" not in fid and "hammerhead" not in fid
        grade = "boats" if areas else "depth" if depth else "none"
        tally[grade] += 1
        row = {**({"areas": areas} if areas else {}), **({"also": also} if also else {}), **({"depth": 1} if depth else {}), **({"notes": NOTES[fid]} if fid in NOTES else {}), **({"quiet": QUIET[fid]} if fid in QUIET else {})}
        if row:
            out[fid] = row
    doc = {"about": "Which side of the state waters line (3 nm Atlantic, 9 nm Gulf) boats catch each fish, by area: [boats that caught one, boats asked; people off one boat counted once, as near as the interviews allow]. best: the side with at least 5 times the catch rate. with: too thin alone, so the neighboring area was counted in to decide. not_in: months with no message, because the other side does well then or too few boats were asked. also: areas that lean the same way, only less, held in the score with the others but with no message. fair: past the line, in at least this many feet, its score stays at fair. depth: its usual depth has a graded source. Built by tools/fish_waters_2026_12/best_water.py.",
           "sources": ["mrip"], "species": out}
    with open(os.path.join(DATA, "fish-best-water.json"), "w", encoding="utf-8") as f:
        f.write(json.dumps(doc, separators=(",", ":")).replace('},"', '},\n"') + "\n")
    print(dict(tally))
    print("no message:", [s["id"] for s in species if s["id"] not in out or not (out[s["id"]].get("areas") or out[s["id"]].get("depth"))])
    print("joined:", [(f, g) for f, r in out.items() for g, a in r.get("areas", {}).items() if a.get("with")])


if __name__ == "__main__":
    main(sys.argv[1])
