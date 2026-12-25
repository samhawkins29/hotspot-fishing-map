"""Gulf Stream gap filler (tools/gulf_stream_gap.py) on made-up water: python3 dev/gulf-stream-gap-check.py"""
import json
import os
import subprocess
import sys
import tempfile

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
G = {"north": 31.5, "south": 23.5, "west": -88.5, "east": -78.5, "width": 501, "height": 401, "step": 0.02}
C = {"north": 31.5, "south": 23.5, "west": -88.5, "east": -78.5, "width": 126, "height": 101}
fails = 0


def ok(c, msg):
    global fails
    print("ok  " if c else "FAIL", msg)
    fails += not c


def run(top, speed):
    """top = how far north the satellite band goes; speed = the model's stream, cm/s. -> (manifest entry, band's north end)"""
    with tempfile.TemporaryDirectory() as d:
        lon = np.linspace(G["west"], G["east"], G["width"])
        sst = np.tile(np.where((lon > -80.1) & (lon < -79.2), 80, 72), (G["height"], 1))
        (sst * 100).astype("<u2").tofile(f"{d}/sst.bin")
        clon = np.linspace(C["west"], C["east"], C["width"])
        v = np.tile(np.where((clon > -80.1) & (clon < -79.2), speed, 0), C["height"]).tolist()
        v[0] = None
        json.dump({"grid": C, "u": [0] * len(v), "v": v}, open(f"{d}/cur.json", "w"))
        ring = [[-80, 25], [-79.2, 25], [-79.2, top], [-80, top], [-80, 25]]
        json.dump({"features": [{"properties": {"kind": "band", "name": "Gulf Stream"}, "geometry": {"type": "Polygon", "coordinates": [ring]}}]},
                  open(f"{d}/gulfstream_latest.json", "w"))
        json.dump({"grids": {"sst": G}, "products": {
            "gulfstream": {"items": [{"file": "gulfstream_latest.json", "time": "2026-12-23T00:00:00Z"}]},
            "currents": {"items": [{"date": "2026-12-24", "file": "cur.json"}]},
            "sst_latest": {"items": [{"file": "sst.bin", "time": "2026-12-25T00:00:00Z"}]}}}, open(f"{d}/manifest.json", "w"))
        subprocess.run([sys.executable, f"{ROOT}/tools/gulf_stream_gap.py", "--out", d, "--depth", f"{ROOT}/data"], check=True, stdout=subprocess.DEVNULL)
        fc = json.load(open(f"{d}/gulfstream_latest.json"))
        ys = [y for f in fc["features"] if f["properties"]["kind"] == "band" for r in f["geometry"]["coordinates"] for _, y in r]
        return json.load(open(f"{d}/manifest.json"))["products"]["gulfstream"]["items"][0], max(ys)


it, north = run(28.3, 180)
ok(it.get("model") and north > 31, f"satellite band ends at Canaveral: redrawn past Jacksonville (to {north:.1f} N) and marked as model")
it, north = run(31.4, 180)
ok(not it.get("model") and north == 31.4, "satellite band is whole: left alone")
it, north = run(28.3, 10)
ok(not it.get("model") and north == 28.3, "the model has no stream there either: left alone")
sys.exit(1 if fails else 0)
