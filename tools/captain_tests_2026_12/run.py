#!/usr/bin/env python3
"""Tests the captains' claims in claims.json against real catches from the area each claim is about. Method: README.md in this folder.

    python3 -I tools/captain_tests_2026_12/run.py CACHE longline.parquet       # needs pandas, numpy, pyarrow; about a minute
    python3 -I tools/captain_tests_2026_12/run.py CACHE longline.parquet 2     # a later round: claims-2.json, results-2.json (or 3)

CACHE holds trips.pkl, catch.pkl and size.pkl from load.py and oi_YEAR.csv from sst.py. Writes results.json beside this file.
"""
import glob
import gzip
import importlib.util
import json
import math
import os
import sys
from multiprocessing import Pool

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..")
sys.path.insert(0, os.path.join(ROOT, "tools"))
from bathy import Bathy  # noqa: E402

# Tests that turned out not to be fair once the numbers were in. They count as "can't say" whichever way they came out.
FLAWS = {
    "start": "The survey gives the interview time and the hours fished, not the run home, so boats that ran far look like late starters",
    "joel_brandenburg_atlantic_mound_ledges": "He says November to January; divers count from May to November, and he doesn't say it beats deeper water",
    "jamie_connell_hawk_channel_patches": "He says fish were there in October, not that it beats deeper water; most dives are May to September",
    "jamie_connell_red_grouper_30ft": "He says fish were there, not that it beats deeper water",
}

BOOT, MIN_CAUGHT, MIN_EXPECTED = 1000, 30, 8
NAMES = {"dolphinfish": "DOLPHIN", "golden_tilefish": "TILEFISH", "tarpon": "ATLANTIC TARPON"}
name = lambda f: NAMES.get(f, f.replace("_", " ").upper())
rng = np.random.default_rng(12)
SPEC = {s["id"]: s for s in json.load(open(os.path.join(ROOT, "data", "hotspot-rules.json"), encoding="utf-8"))["species"]}


def weights(n):
    """BOOT rows of resampling weights for n clusters; the first row is the data itself."""
    w = rng.multinomial(n, np.full(n, 1 / n), size=BOOT).astype(np.float32)
    return np.vstack([np.ones((1, n), np.float32), w])


def table(rows, cell, cluster, hit, ncell):
    """Per cluster and cell: how many trips, how many with the fish."""
    k, u = pd.factorize(rows[cluster])
    n = np.zeros((len(u), ncell), np.float32)
    h = np.zeros_like(n)
    np.add.at(n, (k, rows[cell].to_numpy()), 1)
    np.add.at(h, (k, rows[cell].to_numpy()), hit.to_numpy().astype(np.float32))
    return n, h


def shares(rows, cell, cluster, hit, ncell):
    n, h = table(rows, cell, cluster, hit, ncell)
    w = weights(len(n))
    with np.errstate(all="ignore"):
        return (w @ h) / (w @ n), n.sum(0), h.sum(0)


def mean(a, cols):
    return np.nanmean(a[:, cols], axis=1) if len(cols) else np.full(len(a), np.nan)


def summary(ratio):
    """Point, 90% range and one-sided p that the ratio is over 1."""
    b = ratio[1:]
    b = np.log(np.clip(b[np.isfinite(b)], 0.02, 50))
    if not np.isfinite(ratio[0]) or len(b) < BOOT * .8:
        return None
    se = max(b.std(), 1e-6)
    z = math.log(max(ratio[0], 0.02)) / se
    lo, hi = np.exp(np.percentile(b, [5, 95]))
    return dict(ratio=round(float(ratio[0]), 2), lo=round(float(lo), 2), hi=round(float(hi), 2), p=0.5 * math.erfc(z / 2 ** 0.5), p_less=0.5 * math.erfc(-z / 2 ** 0.5))


T, C, Z = (pd.read_pickle(os.path.join(sys.argv[1], f + ".pkl")) for f in ("trips", "catch", "size"))
T["m"] = T.month.astype(int) - 1
BY = {k: set(g.ID_CODE) for k, g in C.groupby("COMMON")}
clock = pd.to_numeric(T.TIME, errors="coerce")
T["start"] = clock // 100 + clock % 100 / 60 - pd.to_numeric(T.HRSF, errors="coerce")
SST = pd.concat(pd.read_csv(f) for f in sorted(glob.glob(os.path.join(sys.argv[1], "oi_*.csv")))).set_index("day")
SST.index = pd.to_datetime(SST.index, format="%Y%m%d")
# days from the nearest full moon (2000-01-21 04:40 UTC was one), noon Eastern
SYN = 29.530588


def from_full(d):
    x = ((d - pd.Timestamp("2000-01-21 04:40")) / pd.Timedelta(days=1) + 17 / 24) % SYN
    return np.where(x > SYN / 2, x - SYN, x)                                  # negative before the full moon


T["full"] = from_full(T.date)


def near_moon(full, c):
    """Within `days` of the full moon, or inside a `window` such as -6 to -2 (before it)."""
    return full.between(*c["window"]) if "window" in c else full.abs() <= c["days"]


def in_counties(q, c):
    return q[pd.to_numeric(q.CNTY).isin(c["counties"])] if "counties" in c else q


def pick(c, years):
    """The boats a claim is tested on, and whether each caught the fish."""
    q = T[T.region.isin(c["regions"]) & T.year.between(*years) & ~T.year.isin(c.get("skip_years", []))]
    q = in_counties(q, c)
    hit = q.ID_CODE.isin(BY.get(name(c["species"]), set()))
    water = c.get("water", "auto")
    if water == "auto":
        water = hit.groupby(q.water).sum().idxmax()
    q = q[q.water == water]
    return q.assign(hit=hit[q.index]), water


def aimed(q, sp):
    return q[(q.PRIM1_COMMON == name(sp)) | (q.PRIM2_COMMON == name(sp))]


def judge(c, s, half, extra_ok=True):
    """holds / fails / can't say, before the correction for many claims (that is applied to `holds` at the end)."""
    d = c["direction"]
    if s is None:
        return "cant_say"
    if d == "same":
        return "holds" if s["lo"] > .8 else "fails" if s["hi"] < .8 else "cant_say"
    up = d != "less"
    r = [h["ratio"] for h in half if h]
    if (s["ratio"] >= 1.2 if up else s["ratio"] <= .83) and len(r) == 2 and all((x > 1) == up for x in r) and extra_ok:
        return "maybe"
    if s["hi"] < 1.05 if up else s["lo"] > .95:
        return "fails"
    return "cant_say"


def by_month(q, months, regions, need=20):
    """Ratio of the average monthly catch share inside `months` to outside, averaged over regions."""
    ins, outs, all_n, all_h = [], [], 0, 0
    full = []
    for r in regions:
        g = q[q.region == r]
        if not len(g):
            continue
        a, n, h = shares(g, "m", "PSU_ID", g.hit, 12)
        a[:, n < need] = np.nan
        full.append((r, a))
        all_n, all_h = all_n + n, all_h + h
        i, o = [m - 1 for m in months], [m for m in range(12) if m + 1 not in months]
        ins.append(mean(a, i)), outs.append(mean(a, o))
    if not ins:
        return None
    base = [np.nanmean([x[0], y[0]]) or 1 for x, y in zip(ins, outs)]       # so a region with more fish doesn't outweigh the other
    with np.errstate(all="ignore"):
        inside, outside = np.nanmean([x / b for x, b in zip(ins, base)], 0), np.nanmean([x / b for x, b in zip(outs, base)], 0)
        return inside / outside, all_n, all_h, full, float(np.mean([x[0] for x in ins])), float(np.mean([x[0] for x in outs]))


def app_months(sp, region, k):
    """Weights of the app's own best k months: ties share the remaining places."""
    v = np.array(SPEC[sp]["season"][region], float)
    w, left = np.zeros(12), k
    for x in sorted(set(v), reverse=True):
        at = np.where(v == x)[0]
        w[at] = min(1, left / len(at))
        left -= min(left, len(at))
        if left <= 0:
            break
    return w / w.sum()


def against_app(c, reg, sh):
    """Catch share in the captain's months over the share in as many of the app's own best months."""
    v, good = np.nan_to_num(sh), np.isfinite(sh[0])
    cw = np.array([m + 1 in c["months"] for m in range(12)], float) * good
    aw = app_months(c["species"], reg, len(c["months"])) * good
    with np.errstate(all="ignore"):
        return ((v @ cw) / cw.sum()) / ((v @ aw) / aw.sum()) if cw.sum() and aw.sum() else None


def months(c):
    q, water = pick(c, (2005, 2014))
    out = dict(water=water, boats=len(q), caught=int(q.hit.sum()))
    k = c["months"]
    inn = q.month.isin(k)
    if out["caught"] < MIN_CAUGHT or q.hit.mean() * inn.sum() < MIN_EXPECTED:
        return {**out, "verdict": "cant_say", "why": "too few catches"}
    r = by_month(q, k, c["regions"])
    s = summary(r[0])
    half = [summary(h[0]) if h else None for h in (by_month(q[q.year.between(a, b)], k, c["regions"], 10) for a, b in ((2005, 2009), (2010, 2014)))]
    if c.get("skip_years"):
        half = [summary(h[0]) if h else None for h in (by_month(q[q.year.isin(y)], k, c["regions"], 10) for y in ((2005, 2007, 2009), (2006, 2008)))]
    a = aimed(q, c["species"])
    aim = None
    if len(a) >= 100 and a.month.isin(k).sum() >= 20:
        x = by_month(a, k, c["regions"], 5)
        aim = summary(x[0]) if x else None
    out.update(inside=round(100 * r[4], 1), outside=round(100 * r[5], 1), **(s or {}), halves=[h and h["ratio"] for h in half], aimed=aim and [aim["ratio"], aim["lo"], aim["hi"], len(a)])
    ok = aim is None or (aim["ratio"] >= .9 if c["direction"] != "less" else aim["ratio"] <= 1.1)
    out["verdict"] = judge(c, s, half, ok)
    # against the app's own best months, same number of months
    d = [e for e in (against_app(c, reg, sh) for reg, sh in r[3]) if e is not None]
    if d and c["direction"] == "more":
        with np.errstate(all="ignore"):
            x = summary(np.nanmean(d, 0))
        if x:
            out["vs_app"] = [x["ratio"], x["lo"], x["hi"]]
        # the same comparison in the years the app's seasons were corrected with: harder to beat, so a second check
        n = in_counties(T[T.region.isin(c["regions"]) & (T.year >= 2015) & (T.water == water)], c)
        z = by_month(n.assign(hit=n.ID_CODE.isin(BY.get(name(c["species"]), set()))), k, c["regions"])
        d = [e for e in (against_app(c, reg, sh) for reg, sh in z[3]) if e is not None] if z else []
        x = summary(np.nanmean(d, 0)) if d else None
        if x:
            out["vs_app_2015_2025"] = [x["ratio"], x["lo"], x["hi"]]
    # luck: the same number of months, moved round the calendar
    if c["direction"] == "more":
        luck = []
        for t in range(1, 12):
            z = dict(c, months=[(m - 1 + t) % 12 + 1 for m in k])
            y = by_month(q, z["months"], c["regions"])
            sy = summary(y[0]) if y else None
            hy = [summary(h[0]) if h else None for h in (by_month(q[q.year.between(a, b)], z["months"], c["regions"], 10) for a, b in ((2005, 2009), (2010, 2014)))]
            luck.append([judge(z, sy, hy), sy["p"] if sy else 1])
        out["luck"] = luck
    return out


def two(q, c, inside, strata=None):
    """Catch share of the boats inside against those outside; with strata, compared within each stratum (weights: boats inside)."""
    st = np.zeros(len(q), int) if strata is None else pd.factorize(strata)[0]
    q = q.assign(cell=st * 2 + inside.to_numpy().astype(int))
    n, h = table(q, "cell", "PSU_ID", q.hit, 2 * (st.max() + 1))
    w = weights(len(n))
    N, H = w @ n, w @ h
    ni, no, hi, ho = N[:, 1::2], N[:, ::2], H[:, 1::2], H[:, ::2]
    with np.errstate(all="ignore"):
        if strata is None:
            return hi[:, 0] / ni[:, 0] / (ho[:, 0] / no[:, 0])
        t = ni + no                                                          # Mantel-Haenszel risk ratio
        return np.nansum(hi * no / t, 1) / np.nansum(ho * ni / t, 1)


def split(c, q, inside, strata, water):
    out = dict(water=water, boats=len(q), caught=int(q.hit.sum()), boats_inside=int(inside.sum()))
    if out["caught"] < MIN_CAUGHT or q.hit.mean() * inside.sum() < MIN_EXPECTED or q.hit.mean() * (~inside).sum() < MIN_EXPECTED:
        return {**out, "verdict": "cant_say", "why": "too few catches"}
    s = summary(two(q, c, inside, strata))
    half = [summary(two(q[k], c, inside[k], strata[k])) for k in (q.year <= 2014, q.year > 2014)]
    raw = summary(two(q, c, inside))
    out.update(inside=round(100 * q.hit[inside].mean(), 1), outside=round(100 * q.hit[~inside].mean(), 1), **(s or {}), halves=[h and h["ratio"] for h in half],
               raw=raw and [raw["ratio"], raw["lo"], raw["hi"]], verdict=judge(c, s, half))
    return out


def moon(c):
    q, water = pick(c, (2005, 2025))
    q = q[q.month.isin(c.get("months", range(1, 13)))]
    return split(c, q, near_moon(q.full, c), q.region + q.month.astype(str), water)


def start(c):
    q, water = pick(c, (2005, 2025))
    q = q[q.month.isin(c.get("months", range(1, 13))) & q.start.between(3, 14) & ((q.start < c["early"]) | (q.start >= c["late"]))]
    hours = pd.cut(pd.to_numeric(q.HRSF), [0, 3, 4, 5, 6, 8, 24], labels=False).fillna(0).astype(int)
    a = aimed(q, c["species"])
    out = split(c, q, q.start < c["early"], q.region + (q.month // 3 % 4).astype(str) + hours.astype(str) + q.MODE_FX, water)
    if len(a) >= 100:
        x = summary(two(a, c, a.start < c["early"], (a.region + hours[a.index].astype(str) + a.MODE_FX)))
        out["aimed"] = x and [x["ratio"], x["lo"], x["hi"], len(a)]
    return out


def temp(c):
    q, water = pick(c, (2005, 2025))
    q = q[q.month.isin(c.get("months", range(1, 13)))]
    if c["spot"] == "own_off":
        t = pd.concat([SST[r + "_off"].reindex(q.date[q.region == r]).set_axis(q.index[q.region == r]) for r in c["regions"]]).reindex(q.index)
    else:
        t = pd.Series(SST[c["spot"]].reindex(q.date).to_numpy(), q.index)
    q, t = q[t.notna()], t[t.notna()]
    return split(c, q, t.between(*c["band"]), q.region + q.month.astype(str), water)


def size(c):
    q = T[T.region.isin(c["regions"])]
    z = Z[Z.COMMON == name(c["species"])].merge(q, on="ID_CODE")
    if "against" in c:
        z = z[z.water.isin([c["water"], c["against"]])]
        inside, st = z.water == c["water"], z.region + z.year.astype(str)
    else:
        z = z[z.water != "inland"]
        inside, st = z.month.isin(c["months"]), z.region + z.water + z.year.astype(str)
    if inside.sum() < 30:
        return dict(fish=len(z), fish_inside=int(inside.sum()), verdict="cant_say", why="too few fish measured")
    adj = z.inch - z.inch.groupby(st).transform("mean")
    # within-stratum difference: regression of adj on (inside - stratum mean of inside)
    e = inside.astype(float) - inside.astype(float).groupby(st).transform("mean")
    u = pd.DataFrame(dict(p=z.PSU_ID, a=e * adj, b=e * e)).groupby("p").sum()
    w = weights(len(u))
    b = (w @ u.a.to_numpy(np.float32)) / (w @ u.b.to_numpy(np.float32))
    lo, hi = np.percentile(b[1:], [5, 95])
    top = z.inch.quantile(.9)
    hv = []
    for k in (z.year <= 2014, z.year > 2014):
        hv.append(round(float((e * adj)[k].sum() / (e * e)[k].sum()), 1))
    p = 0.5 * math.erfc(b[0] / b[1:].std() / 2 ** .5)
    v = "maybe" if b[0] >= 1 and min(hv) > 0 else "fails" if hi < .5 else "cant_say"
    return dict(fish=len(z), fish_inside=int(inside.sum()), avg_in_inside=round(z.inch[inside].mean(), 1), avg_in_outside=round(z.inch[~inside].mean(), 1),
                inches_bigger=round(float(b[0]), 1), lo=round(float(lo), 1), hi=round(float(hi), 1), halves=hv, p=p,
                top_tenth_in=round(top, 1), top_share=[round(100 * (z.inch[inside] >= top).mean(), 1), round(100 * (z.inch[~inside] >= top).mean(), 1)], verdict=v)


BATHY = Bathy()
AREA = json.load(open(os.path.join(ROOT, "data", "hotspot-rules.json"), encoding="utf-8"))
BOX = {r["id"]: r["bbox"] for r in AREA["regions"]}


def region(lat, lon):
    return next((r for r in AREA["region_assignment"]["priority_order"] if BOX[r][0] <= lon <= BOX[r][2] and BOX[r][1] <= lat <= BOX[r][3]), None)


def survey(which):
    path = os.path.join(ROOT, "dev", "reef-survey", {"serfs": "serfs", "ncrmp": "ncrmp"}.get(which, "gulf-stations") + ".json.gz")
    d = json.load(gzip.open(path))
    if which.startswith("gulf"):
        d = d[which[5:]]
        r = pd.DataFrame([(0, 0, a, b, BATHY.depth(b, a), f) for a, b, f in d["rows"]], columns=["year", "month", "lat", "lon", "ft", "f"])
    else:
        r = pd.DataFrame(d["rows"], columns=["year", "month", "lat", "lon", "ft", "f"])
    r["f"] = [{d["fish"][i] for i in x} for x in r.f]
    r["region"] = [region(a, b) for a, b in zip(r.lat, r.lon)]
    r["PSU_ID"] = (r.lat * 10 // 1).astype(int).astype(str) + "_" + (r.lon * 10 // 1).astype(int).astype(str)
    return r[r.ft > 0]


SURVEY = {}


def longline():
    sp = importlib.util.spec_from_file_location("b", os.path.join(ROOT, "tools", "swordfish_2026_12", "build_catch_cells.py"))
    b = importlib.util.module_from_spec(sp)
    sp.loader.exec_module(b)
    s = b.read_sets(sys.argv[2]).reset_index(drop=True)
    s["ft"] = [BATHY.depth(o, a) for a, o in zip(s.lat, s.lon)]
    s["region"] = [region(a, o) for a, o in zip(s.lat, s.lon)]
    s["day"] = pd.to_datetime(s.date.str[:10])
    s["PSU_ID"] = (s.day.astype("int64") // 86400e9 // 5).astype(int)
    s["full"] = from_full(s.day)
    return s


def per_hook(q, species):
    """Longline sets with the fish's catch and hooks. Swordfish: only sets over 600 ft or more."""
    q = q[q.ft >= 600].copy() if species == "swordfish" else q.copy()
    q["top"], q["bot"] = q[{"swordfish": "sword", "wahoo": "wahoo"}[species]], q.hooks / 1000
    return q


def rate(q, inside, kind):
    """Bootstrapped ratio of catch rates: sites with the fish, or swordfish per hook."""
    q = q.assign(i=inside.to_numpy())
    g = q.groupby(["PSU_ID", "i"])[["top", "bot"]].sum().unstack(fill_value=0)
    w = weights(len(g))
    s = {(k, i): w @ (g[k][i].to_numpy(np.float32) if i in g[k] else np.zeros(len(g), np.float32)) for k in ("top", "bot") for i in (True, False)}
    with np.errstate(all="ignore"):
        return s["top", True] / s["bot", True], s["top", False] / s["bot", False]


def depth(c):
    which = c["survey"]
    if which not in SURVEY:
        SURVEY[which] = longline() if which == "longline" else survey(which)
    q = SURVEY[which]
    q = q[q.region.isin(c["regions"])].copy()
    if which == "longline":
        q = per_hook(q, c["species"])
        k = q.year <= 1998
    else:
        q["top"], q["bot"] = [float(c["species"] in f) for f in q.f], 1.0
        k = q.year <= {"serfs": 2019, "ncrmp": 2018}.get(which, 0)
        if which.startswith("gulf"):
            k = q.lat * 5 // 1 % 2 == 0                                        # no years: split by latitude stripes
    inside = q.ft.between(*c["band"])
    out = dict(survey=which, sites=len(q), sites_inside=int(inside.sum()), caught=int((q.top > 0).sum()))
    if out["caught"] < MIN_CAUGHT or (q.top > 0).mean() * inside.sum() < MIN_EXPECTED:
        return {**out, "verdict": "cant_say", "why": "too few catches"}
    a, b = rate(q, inside, which)
    s = summary(a / b)
    half = [summary(np.divide(*rate(q[x], inside[x], which))) for x in (k, ~k)]
    u = 1 if which == "longline" else 100
    out.update(inside=round(float(a[0]) * u, 1), outside=round(float(b[0]) * u, 1), **(s or {}), halves=[h and h["ratio"] for h in half], verdict=judge(c, s, half))
    sp = SPEC[c["species"]]
    held = q if which != "serfs" else q[q.year >= 2021]
    D = [(sp.get("depth_ft_by_region") or {}).get(r) or sp["depth_ft"] for r in held.region]
    app = pd.Series([x["opt_min"] <= f <= x["opt_max"] for x, f in zip(D, held.ft)], held.index)
    # captain's band against the app's best band, on the same resamples
    h = held.assign(c=inside[held.index], a=app)
    g = pd.DataFrame({"p": h.PSU_ID, "ct": h.top * h.c, "cb": h.bot * h.c, "at": h.top * h.a, "ab": h.bot * h.a}).groupby("p").sum()
    w = weights(len(g))
    f = {k2: w @ g[k2].to_numpy(np.float32) for k2 in g}
    with np.errstate(all="ignore"):
        x = summary((f["ct"] / f["cb"]) / (f["at"] / f["ab"]))
    out["app_band"] = sorted({(x2["opt_min"], x2["opt_max"]) for x2 in D})
    out["app_rate"] = round(float(f["at"][0] / f["ab"][0]) * u, 1)
    if x:
        out["vs_app"] = [x["ratio"], x["lo"], x["hi"]]
    return out


def moon_longline(c):
    if "longline" not in SURVEY:
        SURVEY["longline"] = longline()
    q = SURVEY["longline"]
    q = per_hook(q[q.region.isin(c["regions"])], c["species"])
    inside, k = near_moon(q.full, c), q.year <= 1998
    out = dict(sites=len(q), sites_inside=int(inside.sum()), caught=int((q.top > 0).sum()))
    if out["caught"] < MIN_CAUGHT or (q.top > 0).mean() * inside.sum() < MIN_EXPECTED:
        return {**out, "verdict": "cant_say", "why": "too few catches"}
    a, b = rate(q, inside, "")
    s = summary(a / b)
    half = [summary(np.divide(*rate(q[x], inside[x], ""))) for x in (k, ~k)]
    return dict(**out, inside=round(float(a[0]), 1), outside=round(float(b[0]), 1), **s,
                halves=[h and h["ratio"] for h in half], verdict=judge(c, s, half))


def run(c):
    global rng
    rng = np.random.default_rng(c["n"])
    r = {**c, **globals()[c["kind"]](c)}
    flaw = FLAWS.get(c["kind"]) or FLAWS.get(c["tip"])
    if flaw:
        r.update(raw_verdict=r["verdict"], verdict="cant_say", why=flaw)
    return r


def main():
    part = "-" + sys.argv[3] if len(sys.argv) > 3 else ""
    claims = json.load(open(os.path.join(HERE, f"claims{part}.json"), encoding="utf-8"))["claims"]
    if len(sys.argv) > 2:
        SURVEY["longline"] = longline()                                       # read once, before the work is shared out
    with Pool(4) as pool:
        out = pool.map(run, claims, chunksize=4)
    pv = lambda c: c.get("p_less" if c["direction"] == "less" else "p", 1)
    tested = sorted((c for c in out if c["direction"] != "same" and "p" in c and "raw_verdict" not in c), key=pv)
    cut = max([pv(c) for i, c in enumerate(tested) if pv(c) <= 0.10 * (i + 1) / len(tested)], default=0)
    for c in out:
        if c["verdict"] == "maybe":
            c["verdict"] = "holds" if pv(c) <= cut else "cant_say"
        if c["verdict"] == "holds" and c.get("vs_app"):
            c["helps"] = c["vs_app"][1] > 1
            if c["helps"] and c["kind"] == "months":
                c["helps_again"] = c.get("vs_app_2015_2025", [0, 0])[1] > 1
        if "luck" in c:
            c["luck"] = [sum(v == "maybe" and p <= cut for v, p in c["luck"]), len(c["luck"])]
        for k in ("p", "p_less"):
            if k in c:
                c[k] = float(f"{c[k]:.2g}")
    with open(os.path.join(HERE, f"results{part}.json"), "w", encoding="utf-8") as f:
        f.write('{"p_cut": %.4f, "results": [\n' % cut + ",\n".join(json.dumps(c) for c in out) + "\n]}\n")
    for c in out:
        print(c["n"], c["kind"], c["tip"][:40], c["species"], "/".join(c["regions"]), c["verdict"], c.get("ratio", c.get("inches_bigger", "")), "helps" if c.get("helps") else "", "again" if c.get("helps_again") else "")
    v = [c for c in out if c["kind"] == "months" and c["direction"] == "more" and "ratio" in c]
    x = [c["vs_app"] for c in v if "vs_app" in c]
    print(len(v), "month claims with enough catches:", sum(c["verdict"] == "holds" for c in v), "hold; random months would pass",
          f"{sum(c['luck'][0] for c in v) / sum(c['luck'][1] for c in v):.0%}", "of the time")
    print("Captains' months over the app's best months: average", round(float(np.exp(np.mean([math.log(a[0]) for a in x]))), 2),
          "| better", sum(a[1] > 1 for a in x), "worse", sum(a[2] < 1 for a in x), "no clear difference", sum(a[1] <= 1 <= a[2] for a in x))
    print({k: sum(c["verdict"] == k for c in out) for k in ("holds", "fails", "cant_say")})


if __name__ == "__main__":
    main()
