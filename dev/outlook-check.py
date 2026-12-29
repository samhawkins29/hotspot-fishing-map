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

# offshore text (past 60 nm), wording from the National Hurricane Center
OFF = """
000
GMZ056-300100-
N Central Gulf of America Offshore Waters-
757 AM EST Tue Dec 29 2026

...GALE WARNING FRI NIGHT...

.TODAY...NW to N winds 10 to 15 kt. Seas 3 ft or less.
.TONIGHT...NE winds 10 kt. Seas 3 ft or less. Scattered tstms.
.FRI NIGHT...NW winds 30 to 35 kt. Seas 9 to
14 ft.

$$

GMZ057-300100-
NE Gulf of America N of 26N E of 87W-
1157 PM CDT Tue Jul 7 2026

...GALE WARNING...

.OVERNIGHT...N winds 35 kt. Seas 12 ft.

$$
"""
far = ff.offshore_text(OFF)
when, per = far["GMZ056"]
ok(when == "2026-12-29T07:57:00-05:00" and [p["name"] for p in per] == ["Today", "Tonight", "Friday Night"], "offshore: issue time and days")
ok(per[2]["text"] == "GALE WARNING FRI NIGHT. NW winds 30 to 35 kt. Seas 9 to 14 ft." and "GALE" not in per[0]["text"], "offshore: a warning goes with the day it names")
ok(far["GMZ057"][0] == "2026-07-07T23:57:00-05:00" and far["GMZ057"][1][0]["text"].startswith("GALE WARNING. "), "offshore: a warning with no day counts now")
W = lambda head: [d for i, d in enumerate(["TONIGHT", "WED", "WED NIGHT", "THU", "THU NIGHT", "FRI", "SAT"]) if ff.warned(head, d, i)]
ok(W("GALE WARNING") == ["TONIGHT", "WED"], "a bare warning covers the first two periods")
ok(W("GALE WARNING THU NIGHT") == ["THU", "THU NIGHT"], "a warning naming a day covers that day")
ok(W("GALE WARNING TONIGHT AND FRI") == ["TONIGHT", "WED", "FRI"], "tonight and a named day covers both")
ok(W("GALE WARNING WED THROUGH FRI") == ["TONIGHT", "WED", "WED NIGHT", "THU", "THU NIGHT", "FRI"], "through covers the days between")
class _Src:  # every offshore zone must come out, wherever its point sits
    def get(self, path):
        if path.startswith("/products/types"):
            return {"@graph": [{"id": "x"}]}
        if path == "/products/x":
            return {"productText": "\n$$\n".join(f"{z}-300000-\nName\n230 PM EST Tue Dec 29 2026\n\n.TONIGHT...N winds 5 kt. Seas 1 ft.\n" for z in ff.OFFSHORE)}
        if path.startswith("/alerts"):
            return {"features": []}
        raise OSError("offline")
_got = [z["id"] for z in ff.build(_Src(), None)["zones"]]
ok(_got == list(ff.OFFSHORE), f"every offshore zone comes out ({_got})")
ok(ff.offshore_text("no zones here") == {} and ff.offshore_text(None) == {}, "offshore: nothing to read gives nothing")
# outlines: a long straight side with a packed coast must keep its far corners
coast = [[-86 + i / 1000, 30 + (i % 2) / 5000] for i in range(1000)]
ring = coast + [[-85.0, 29.0], [-86.0, 29.0], coast[0]]
thin = ff.simplify(ring)
ok(len(thin) <= ff.MAX_RING_PTS and all(ff.point_in_ring(x, y, thin) for x, y in [(-85.02, 29.02), (-85.98, 29.02), (-85.5, 29.97)]), f"outline keeps its corners ({len(thin)} points)")
for z in ("GMZ751", "GMZ635", "GMZ735", "GMZ633", "GMZ032", "GMZ034"):
    ok(any(s[0] == z for s in ff.SEED), f"{z} is asked for")
print("all passed" if not fails else f"{fails} failed")
sys.exit(bool(fails))
