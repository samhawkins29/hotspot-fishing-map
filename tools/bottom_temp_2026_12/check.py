#!/usr/bin/env python3
"""Check the bottom temperature model against real temperature casts (the numbers in docs/BOTTOM-TEMP.md).

    python tools/bottom_temp_2026_12/check.py CACHE_FOLDER

Casts: GTSPP, NOAA CoastWatch ERDDAP erdGtsppBest, 2024-01-27 (first day of the public RTOFS archive) on. Most are ship XBTs on
a line out of Mayport. Model: the file fetch_bottom_temp.py would have shown at the time of the cast. Those runs start
before the cast was taken, so the cast itself can't have been fed into them. The first run downloads for a few minutes.
"""
import csv, os, sys, urllib.request
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from datetime import date, datetime, timedelta, timezone

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import fetch_bottom_temp as fb  # noqa: E402

URL = ("https://coastwatch.pfeg.noaa.gov/erddap/tabledap/erdGtsppBest.csv?station_id,longitude,latitude,time,depth,temperature"
       "&time%3E={a}&time%3C{b}&longitude%3E=-88.5&longitude%3C=-78.5&latitude%3E=23.5&latitude%3C=31.5&depth%3C=300")


def get_casts(cache):
    for y in range(2024, date.today().year + 1):
        p = os.path.join(cache, f"gtspp_{y}.csv")
        if not os.path.exists(p):
            urllib.request.urlretrieve(URL.format(a=f"{y}-01-27" if y == 2024 else f"{y}-01-01", b=f"{y + 1}-01-01"), p)
    casts = defaultdict(list)
    for p in sorted(os.listdir(cache)):
        if p.startswith("gtspp_"):
            for r in list(csv.reader(open(os.path.join(cache, p))))[2:]:
                if r[5] not in ("", "NaN") and 2 < float(r[5]) < 35:
                    casts[r[0], float(r[2]), float(r[1]), r[3]].append((float(r[4]), float(r[5])))
    return casts


def pick_casts(casts, h, dep):
    """Casts that reach the bottom, with the reading at the app's depth."""
    out, bad = [], 0
    for (_, lat, lon, t), p in casts.items():
        if len(p) < 5:
            continue
        r = round((h["north"] - lat) / (h["north"] - h["south"]) * (h["height"] - 1))
        c = round((lon - h["west"]) / (h["east"] - h["west"]) * (h["width"] - 1))
        d = float(dep[r, c])
        p.sort()
        z, T = np.array(p).T
        if not fb.MIN_FT <= d <= fb.MAX_FT or z[-1] < 0.85 * d * fb.FT:
            continue
        top, bottom = T[0] * 1.8 + 32, np.interp(d * fb.FT, z, T) * 1.8 + 32
        if bottom > top + 2 or top > 90.5:  # a probe that failed or hit the bottom early reads hot
            bad += 1
            continue
        out.append(dict(lat=lat, lon=lon, t=datetime.fromisoformat(t.replace("Z", "+00:00")), ft=d, top=top, obs=bottom))
    return out, bad


def model_for(job):
    cache, day, tag = job
    p = os.path.join(cache, f"rtofs_{day:%Y%m%d}_{tag}.npz")
    if not os.path.exists(p):
        try:
            m = fb.read_model(day, tag)
        except Exception as e:  # noqa: BLE001
            print("no model", day.date(), tag, repr(e)[:80])
            return job, None
        np.savez_compressed(p, **{k: m[k] for k in ("T", "z", "lats", "lons")})
    return job, p


def shown_at(t):
    """What the app would show: the day's run is out by about 14 UTC; before that, yesterday's."""
    day = datetime(t.year, t.month, t.day, tzinfo=timezone.utc)
    if t.hour < 14:
        day -= timedelta(days=1)
    return day, min(fb.LEADS, key=lambda k: abs((day + timedelta(hours=fb.LEADS[k]) - t).total_seconds()))


def line(name, o, k="mod"):
    if len(o) < 4:
        return
    a, b = np.array([x["obs"] for x in o]), np.array([x[k] for x in o])
    e = b - a
    print(f"{name:42s} n={len(o):4d}  bias {e.mean():+5.1f}  typical miss {np.abs(e).mean():4.1f}  9 in 10 within {np.percentile(np.abs(e), 90):4.1f}  "
          f"r {np.corrcoef(a, b)[0, 1]:5.2f}  within 3F {100 * np.mean(np.abs(e) <= 3):3.0f}%")


def main():
    cache = sys.argv[1]
    os.makedirs(cache, exist_ok=True)
    h, dep = fb.depth_grid(os.path.join(HERE, "..", "..", "data"))
    obs, bad = pick_casts(get_casts(cache), h, dep)
    jobs = {(cache, *shown_at(o["t"])) for o in obs}
    with ProcessPoolExecutor(8) as ex:
        files = dict(ex.map(model_for, sorted(jobs)))
    for o in obs:
        p = files[(cache, *shown_at(o["t"]))]
        o["mod"], o["modtop"] = (float(fb.at_depth(np.load(p), o["lat"], o["lon"], ft * fb.FT)) * 1.8 + 32 if p else np.nan for ft in (o["ft"], 0))
    obs = [o for o in obs if np.isfinite(o["mod"])]
    print(f"{len(obs)} casts to the bottom, {bad} bad ones left out, {min(o['t'] for o in obs):%Y-%m-%d} to {max(o['t'] for o in obs):%Y-%m-%d}\n")
    ne = [o for o in obs if o["lat"] >= 27.5 and o["lon"] > -81.7]
    groups = [("Northeast, all", ne), ("Northeast, 40-200 ft", [o for o in ne if o["ft"] <= 200]), ("Northeast, 200-600 ft", [o for o in ne if o["ft"] > 200]),
              ("Northeast, 40-200 ft, July-September", [o for o in ne if o["ft"] <= 200 and 7 <= o["t"].month <= 9]),
              ("  when 8F+ colder than the surface", [o for o in ne if o["ft"] <= 200 and o["top"] - o["obs"] >= 8]),
              ("Southeast (south of 27.5 N)", [o for o in obs if o["lat"] < 27.5 and o["lon"] > -81.7]), ("Gulf", [o for o in obs if o["lon"] <= -81.7]),
              ("Gulf, 40-200 ft", [o for o in obs if o["lon"] <= -81.7 and o["ft"] <= 200])]
    for name, g in groups:
        line(name, g)
        line("    if you used the surface instead", g, "top")
    print("\nCold bottom water flag (model surface 5 F+ above model bottom), measured minus model:")
    for name, lo, hi in (("40-200 ft", 0, 200), ("200-600 ft", 200, 600)):
        g = [o for o in ne if lo < o["ft"] <= hi and o["modtop"] - o["mod"] >= fb.COLD_GAP_F]
        e = np.array([o["obs"] - o["mod"] for o in g])
        print(f"  {name}: {len(g)} casts on {len({o['t'].date() for o in g})} days, average {e.mean():+.1f}, middle half {np.percentile(e, 25):+.1f} to {np.percentile(e, 75):+.1f}")
    print(f"\nDays with casts: {len({o['t'].date() for o in obs})}, northeast {len({o['t'].date() for o in ne})}")
    print("Northeast, 40-200 ft, by cruise day: casts, measured, model, surface (F)")
    days = defaultdict(list)
    for o in ne:
        if o["ft"] <= 200:
            days[o["t"].date()].append(o)
    for d, g in sorted(days.items()):
        if len(g) > 3:
            print(f"  {d}  {len(g):2d}  " + "  ".join(f"{np.mean([o[k] for o in g]):5.1f}" for k in ("obs", "mod", "top")))


if __name__ == "__main__":
    main()
