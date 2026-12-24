#!/usr/bin/env python3
"""tools/fetch_outlook.py without the network: byte ranges, day windows, directions, cell choice.
Also the issue time fix in tools/fetch_forecast.py.
python3 dev/outlook-check.py   (needs numpy)"""
import datetime as dt, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools"))
import fetch_forecast as ff
import fetch_outlook as fo

fails = 0


def ok(cond, msg):
    global fails
    print("ok  " if cond else "FAIL", msg)
    fails += not cond


idx = "\n".join(["1:0:d=2026122306:WIND:surface:240 hour fcst:", "2:420:d=2026122306:WDIR:surface:240 hour fcst:",
                 "3:1005:d=2026122306:UGRD:surface:240 hour fcst:", "4:1855:d=2026122306:HTSGW:surface:240 hour fcst:",
                 "5:2156:d=2026122306:PERPW:surface:240 hour fcst:"])
ok(fo.field_ranges(idx) == {"WIND": (0, 419), "WDIR": (420, 1004), "HTSGW": (1855, 2155), "PERPW": (2156, "")}, "byte ranges from the .idx")
try:
    fo.field_ranges(idx.replace("HTSGW", "OTHER"))
    ok(False, "missing field raises")
except ValueError:
    ok(True, "missing field raises")

ok(fo.main_direction([350, 10, 5], [10, 10, 10]) == "N", "directions average across north")
ok(fo.main_direction([0, 180], [10, 10]) == "Variable", "opposite winds: Variable")

tz = fo.zone_tz({"lat": 30.3, "lon": -81.3})
t0 = dt.datetime(2026, 12, 25, 6, tzinfo=dt.timezone.utc)
steps = [(t0 + dt.timedelta(hours=3 * i), 5.0 + i, 45.0, 1.0, 8.0) for i in range(12)]
d = fo.daily(steps, tz, False)
# local 1,4,7,10,13,16,19... EST: the day keeps 7,10,13,16 (steps 2-5)
ok(len(d) == 1 and d[0] == {"d": "2026-12-25", "w": [14, 19], "dir": "NE", "s": [3, 3], "p": 8}, f"6 am to 6 pm local, kt and ft, short second day dropped ({d})")
ok("s" not in fo.daily(steps, tz, True)[0], "bays: wind only")
nan = [(t, w, a, float("nan"), float("nan")) for t, w, a, _, _ in steps]
ok("s" not in fo.daily(nan, tz, False)[0], "no wave value: no seas shown")
ok(str(fo.zone_tz({"lat": 30.2, "lon": -86.7})) == "America/Chicago", "Destin is on Central time")

lats, lons = (a.ravel() for a in np.meshgrid(np.arange(30, 31, 1 / 6), np.arange(-82, -80, 1 / 6), indexing="ij"))
sea = lons > -81.4
ring = [[-81.6, 30.0], [-81.0, 30.0], [-81.0, 30.6], [-81.6, 30.6], [-81.6, 30.0]]
i = fo.pick_cell({"lat": 30.3, "lon": -81.5, "rings": [ring]}, lats, lons, sea)
ok(sea[i] and fo.in_ring(lons[i], lats[i], ring), "cell is at sea and inside the zone")
ok(fo.pick_cell({"lat": 30.3, "lon": -83.5}, lats, lons, sea) is None, "no sea cell close by: none")
now = dt.datetime(2026, 12, 24, 6, 27, tzinfo=dt.timezone.utc)
ok(ff.issue_time("2026-12-24T12:20:00-05:00", now) == "2026-12-24T00:20:00-05:00", "12:20 am sent as noon is put back to midnight")
ok(ff.issue_time("2026-12-24T12:20:00-05:00", now + dt.timedelta(hours=12)) == "2026-12-24T12:20:00-05:00", "a real 12:20 pm stays")
ok(ff.issue_time("2026-12-23T21:28:00-05:00", now) == "2026-12-23T21:28:00-05:00", "a normal time stays")
ok(ff.issue_time(None, now) is None, "no time stays empty")
print("all passed" if not fails else f"{fails} failed")
sys.exit(bool(fails))
