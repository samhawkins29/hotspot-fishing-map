#!/usr/bin/env python3
"""Turn the hand-transcribed 1963 fishing grounds (grounds.txt) into data/old-grounds.json.

    python3 -I tools/old_grounds_1963/build.py [--check]

Every ground is checked against today's depth grid: the printed depth range should turn up inside
(or right next to) the printed box. That catches both our typing slips and the report's misprints.
--check only reports; nothing is written.
"""
import json, re, sys
from array import array
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
KIND = {"PA": "party", "CH": "charter", "CO": "commercial"}
# The report's fish names -> our fish ids. Its species list gives "Black Grouper" as Mycteroperca
# microlepis, which is the gag; it calls the true black grouper "Southern Black Grouper".
FISH = {
    "Sea Bass": "black_sea_bass", "Red Snapper": "red_snapper", "Red Grouper": "red_grouper",
    "Black Grouper": "gag", "Southern Black Grouper": "black_grouper", "Scamp": "scamp",
    "Warsaw Grouper": None, "Groupers": None, "Snappers": None,
    "Vermilion Snapper": "vermilion_snapper", "Yellow Eye Snapper": "silk_snapper",
    "Mutton Snapper": "mutton_snapper", "Yellowtail Snapper": "yellowtail_snapper",
    "Mangrove Snapper": "gray_snapper", "Grunt": None, "Porgy": None,
    "Trigger Fish": "gray_triggerfish", "Amberjack": "greater_amberjack", "Cobia": "cobia",
    "King Mackerel": "king_mackerel", "Spanish Mackerel": "spanish_mackerel", "Cero Mackerel": "cero",
    "Bonito": "little_tunny", "Dolphin": "dolphinfish", "Sailfish": "sailfish", "Barracuda": "great_barracuda",
    "Bluefish": "bluefish", "Tarpon": "tarpon", "Snook": "common_snook", "Redfish": "red_drum",
    "Speckled Trout": "spotted_seatrout", "Tilefish": "golden_tilefish", "Jack Crevalle": "crevalle_jack",
    "Jacks": None, "Blue Runner": "blue_runner", "Flounder": None, "Jew Fish": "goliath_grouper",
}
# What to call them on the card, where the 1963 name would mislead today.
SAY = {"Black Grouper": "Gag", "Southern Black Grouper": "Black grouper", "Sea Bass": "Black sea bass",
       "Yellow Eye Snapper": "Yelloweye (silk) snapper", "Mangrove Snapper": "Mangrove snapper",
       "Trigger Fish": "Triggerfish", "Jew Fish": "Goliath grouper", "Dolphin": "Mahi",
       "Cero Mackerel": "Cero", "Speckled Trout": "Seatrout", "Redfish": "Redfish", "Grunt": "Grunts",
       "Bonito": "Bonito (little tunny)", "Porgy": "Porgies"}
EFFORT = ["Slight", "Moderate", "Heavy", "Intense"]
SEASONS = {"Winter", "Spring", "Summer", "Fall", "July", "August", "All year"}
# Long, slanted grounds a plain box would draw wrong. Corners read off the report's maps II and VI.
SHAPES = {
    "1-CO-E": [(-80.617, 30.30), (-80.595, 30.30), (-80.56, 29.97), (-80.58, 29.97)],
    "1-CO-L": [(-80.342, 29.58), (-80.317, 29.58), (-80.142, 28.84), (-80.20, 28.84)],
    "14-PA-S": [(-83.452, 27.723), (-83.422, 27.68), (-83.088, 27.84), (-83.10, 27.89)],
}
MIN_HALF = 0.5 / 60  # a single printed latitude or longitude is good to about half a minute


def deg(t):
    d, m = t.split()
    assert 0 <= float(m) < 60, t
    return int(d) + float(m) / 60


def span(t):
    a = [deg(x) for x in t.split("-")]
    lo, hi = min(a), max(a)
    if hi - lo < 2 * MIN_HALF:
        lo, hi = (lo + hi) / 2 - MIN_HALF, (lo + hi) / 2 + MIN_HALF
    return lo, hi


def feet(t):
    m = re.fullmatch(r"([\d.]+)(?:-([\d.]+))? (fm|ft)", t)
    k = 6 if m[3] == "fm" else 1
    lo = float(m[1]) * k
    return round(lo), round(float(m[2]) * k if m[2] else lo)


def seasons(t):
    if t == "All year":
        return [t]
    out = t.split()
    assert set(out) <= SEASONS, t
    return out


def grid():
    h = json.loads((ROOT / "data/depth.json").read_text())
    v = array("H"); v.frombytes((ROOT / "data/depth.bin").read_bytes())
    if sys.byteorder == "big": v.byteswap()
    return h, v


def depths(g, w, s, e, n, pad):
    h, v = g
    fx = lambda x: (x - h["west"]) / (h["east"] - h["west"]) * (h["width"] - 1)
    fy = lambda y: (h["north"] - y) / (h["north"] - h["south"]) * (h["height"] - 1)
    out = []
    for j in range(round(fy(n)) - pad, round(fy(s)) + pad + 1):
        for i in range(round(fx(w)) - pad, round(fx(e)) + pad + 1):
            d = v[j * h["width"] + i]
            if d: out.append(d)
    return sorted(out)


def main():
    ids = {s["id"] for s in json.loads((ROOT / "data/hotspot-rules.json").read_text())["species"]}
    g, feats, bad, seen = grid(), [], [], Counter()
    for line in (ROOT / "tools/old_grounds_1963/grounds.txt").read_text().splitlines():
        if not line or line.startswith("#"): continue
        c = line.split("|")
        assert len(c) == 12, line
        table, area, name, lat, lon, dep, bottom, fish, fished, best, effort, note = c
        assert effort in EFFORT, line
        s, n = span(lat); e, w = (-x for x in span(lon))
        lo, hi = feet(dep)
        fish = [f.strip() for f in fish.split(",")]
        for f in fish:
            assert f in FISH, f
            assert FISH[f] is None or FISH[f] in ids, f"no such fish id: {FISH[f]}"
        key = f"{table}-{area}"; seen[key] += 1
        ring = SHAPES.get(key) or [(w, s), (e, s), (e, n), (w, n)]
        if key in SHAPES:
            w, e = min(x for x, _ in ring), max(x for x, _ in ring)
            note = note or "The table gives one longitude; the slanted shape is read off the report's map"
        d = depths(g, w, s, e, n, 1)
        rough = False
        slack = max(12, 0.2 * hi)
        if not d or d[-1] < lo - slack or d[0] > hi + slack:
            rough = True
            bad.append(f"{key} {name or '(no name)'} {lat} / {lon}: printed {lo}-{hi} ft, grid {d[0] if d else '-'}-{d[-1] if d else '-'} ft")
        p = {"id": key, "kind": KIND[area[:2]], "depth_ft": [lo, hi], "bottom": bottom,
             "fish": [SAY.get(f, f[0] + f[1:].lower()) for f in fish],
             "species": [FISH[f] for f in fish if FISH[f]], "effort": effort.lower()}
        p["sq_nm"] = round(abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1]))) / 2 * 3600 * 0.88, 1)
        if name: p["name"] = name
        if fished: p["fished"] = seasons(fished)
        if best: p["best"] = seasons(best)
        if note: p["note"] = note
        if rough: p["rough"] = True  # printed position and depth disagree with today's grid
        r = lambda x: round(x, 4)
        feats.append({"type": "Feature", "properties": p, "geometry": {"type": "Polygon", "coordinates": [
            [[r(x), r(y)] for x, y in ring + ring[:1]]]}})
    assert max(seen.values()) == 1, seen.most_common(3)
    print(len(feats), "grounds;", len(bad), "whose printed depth isn't on today's grid there:")
    print("\n".join("  " + b for b in bad))
    if "--check" in sys.argv: return
    out = {"type": "FeatureCollection",
           "source": "Moe, M.A. Jr. 1963. A Survey of Offshore Fishing in Florida. Florida State Board of Conservation, "
                     "Professional Papers Series No. 4. (SEDAR28-RD05)",
           "url": "https://sedarweb.org/documents/s28rd05-a-survey-of-offshore-fishing-in-florida/",
           "features": feats}
    dst = ROOT / "data/old-grounds.json"
    dst.write_text("{" + ",\n".join(f"{json.dumps(k)}: " + (json.dumps(v) if k != "features" else
                   "[\n" + ",\n".join(json.dumps(f, ensure_ascii=False, separators=(",", ":")) for f in v) + "\n]") for k, v in out.items()) + "}\n")
    print("wrote", dst.relative_to(ROOT), dst.stat().st_size // 1024, "KB")


main()
