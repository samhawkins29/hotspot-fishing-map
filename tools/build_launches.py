#!/usr/bin/env python3
"""Build data/launches.json: marinas you can leave from, and the run by water from every ramp and marina to its inlets
("Leaving from", js/leaving.js). Run it after tools/build_ramps.py, or when an inlet in js/inlets.js is added or moved.

  marinas  the FWC marina inventory: recreational marinas in use, public or private, that reach an inlet by water.
           Condo, restaurant and home docks, military, commercial, repair and sales yards are left out.
  out      [[inlet id, nm], ...] up to MAX_OUT, for marinas and (by ramp id) for the ramps in data/ramps.json. Nearest first, but
           an inlet marked "go_last" in the warnings ("caution" in data/ramp-barriers.json) goes last, and one closed to boats ("blocked") is left out.
           nm is to where the trip starts: the inlet, or its `exit` in js/inlets.js where the way in is a long channel or a reef gap.
  caution  inlet id -> the warning

Distances follow the same ~100 m water grid as tools/build_ramps.py, blocked inlets included. The grid knows no bridge
heights and no channel depths. Fishing aid only. Not for navigation.

usage: python3 -I tools/build_launches.py REPO_DIR [RAW_MARINAS_GEOJSON ...]
  With no raw files it downloads the FWC inventory (gis.myfwc.com, public).
needs: numpy, pillow, scipy, scikit-image (tools/requirements.txt). About a minute.
"""
import json
import math
import os
import re
import sys
import time
import urllib.request

import numpy as np
from skimage.graph import MCP_Geometric

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_ramps import NORTH, WEST, R, NM_PER_DEG, WIN_LAT, WIN_LON, clean, apply_barriers, load_water, snap_to_water  # noqa: E402

FWC = ('https://gis.myfwc.com/hosting/rest/services/Open_Data/Marinas_Florida/MapServer/6/query'
       '?where=1%3D1&outFields=*&outSR=4326&orderByFields=OBJECTID&resultRecordCount=2000&f=geojson&resultOffset=')
KEEP = re.compile(r'^Marina - (Public|Private) - Recreational - (Wet|Dry)')
MAX_NM = 40.0       # farther by water than this from an inlet is not an ocean trip
MAX_OUT = 3
EXTRA_NM = 25.0     # another inlet this much farther than the nearest is no real choice


def fetch_raw():
    feats, off = [], 0
    while True:
        with urllib.request.urlopen(FWC + str(off), timeout=120) as r:
            got = json.load(r).get('features', [])
        feats += got
        if len(got) < 2000: return feats
        off += 2000


def read_inlets(repo):
    src = open(os.path.join(repo, 'js', 'inlets.js'), encoding='utf8').read()
    return [(i, float(ea or a), float(eo or o), float(a), float(o)) for i, a, o, ea, eo in
            re.findall(r"\{ id: '(\w+)', name: .*?, lat: ([\d.]+), lon: (-[\d.]+)(?:, exit: \{ lat: ([\d.]+), lon: (-[\d.]+))?", src)]


def nm_between(a, b, c, d):
    return NM_PER_DEG * math.hypot(a - c, (b - d) * math.cos(math.radians(a)))


def main():
    repo, raw, t0 = sys.argv[1], sys.argv[2:], time.time()
    feats = [f for p in raw for f in json.load(open(p))['features']] if raw else fetch_raw()
    ramps = json.load(open(os.path.join(repo, 'data', 'ramps.json')))['ramps']
    water = load_water(repo)
    barriers = json.load(open(os.path.join(repo, 'data', 'ramp-barriers.json')))
    apply_barriers(water, barriers)

    marinas, seen = [], set()
    for f in feats:
        p = f['properties']
        use = KEEP.match(p['Usage'] or '')
        if not use or not re.match(r'O?p?er', clean(p['Status'])) or not f.get('geometry'): continue
        lon, lat = f['geometry']['coordinates'][:2]
        name = re.sub(r'\s*-\s*(Boat Slips.*|Yacht Dock)$', '', clean(p['Name']))
        if (name, round(lat, 2), round(lon, 2)) in seen: continue   # listed once per dock
        seen.add((name, round(lat, 2), round(lon, 2)))
        note = clean(p['Notes'])
        year = clean(p['Verificati'])
        marinas.append({'id': clean(p['FWC_ID']), 'name': name, 'lat': round(lat, 5), 'lon': round(lon, 5), 'city': clean(p['City']),
                        'county': clean(p['County']), 'water': clean(p['Wat_Name']),
                        'private': use[1] == 'Private' or note.startswith('Private'),
                        'gas': p['Gas'] == 'G' and p['Fuel_Access'] == 'Public Fuel Dock',
                        'seen': int(year) if re.fullmatch(r'20\d\d', year) else None})

    places = [('m', m) for m in marinas] + [('r', r) for r in ramps]
    snaps = [snap_to_water(water, p['lat'], p['lon']) for _, p in places]
    off = [r['id'] for r, s in zip(ramps, snaps[len(marinas):]) if s and abs((round(s[2], 1) or 0) - (r['approx'] or 0)) > 0.05]
    print(len(marinas), 'marinas', len(ramps), 'ramps;', 'gap differs from ramps.json:', off, '%.0fs' % (time.time() - t0))

    out = [[] for _ in places]
    caution, last = {}, set()   # last: an inlet offered after the others ("go_last")
    for iid, lat, lon, ilat, ilon in read_inlets(repo):
        if any(nm_between(ilat, ilon, y, x) < 1.5 for b in barriers.get('blocked', []) for x, y in b['line']): print('closed to boats:', iid); continue
        for c in barriers.get('caution', []):
            if nm_between(ilat, ilon, c['lat'], c['lon']) <= 1:
                caution[iid] = c['text']
                if c.get('go_last'): last.add(iid)
        at = snap_to_water(water, lat, lon)
        if at is None: print('no water at', iid); continue
        sr, sc, _ = at
        r0, r1 = max(0, sr - int(WIN_LAT * R)), min(water.shape[0], sr + int(WIN_LAT * R) + 1)
        c0, c1 = max(0, sc - int(WIN_LON * R)), min(water.shape[1], sc + int(WIN_LON * R) + 1)
        cost = np.where(water[r0:r1, c0:c1], 1.0, np.inf)
        m = MCP_Geometric(cost, sampling=(NM_PER_DEG / R, NM_PER_DEG / R * math.cos(math.radians(lat))), fully_connected=True)
        cum, _ = m.find_costs([(sr - r0, sc - c0)])
        for k, s in enumerate(snaps):
            if s is None or not (r0 <= s[0] < r1 and c0 <= s[1] < c1): continue
            nm = float(cum[s[0] - r0, s[1] - c0]) + s[2]
            if math.isfinite(nm) and nm <= MAX_NM: out[k].append((nm, iid))
    for k, o in enumerate(out):
        o.sort()
        near = [[i, round(d, 1)] for d, i in o[:MAX_OUT] if d <= o[0][0] + EXTRA_NM]
        out[k] = sorted(near, key=lambda x: x[0] in last)

    kept = [{**{k: v for k, v in m.items() if v or k == 'name'}, 'out': o} for (_, m), o in zip(places, out) if o and _ == 'm']
    kept.sort(key=lambda m: m['name'].lower())
    ramp_out = {r['id']: o for (_, r), o in zip(places, out) if o and _ == 'r' and r['exits']}   # no exits = no way to the sea
    doc = {'version': 1, 'built': time.strftime('%Y-%m-%d'),
           'source': 'FWC marina inventory (gis.myfwc.com Open_Data/Marinas_Florida). FWC gives no guarantee that it is complete or accurate; '
                     '"seen" is the year FWC last checked each one. Runs by water over the NOAA ENC water outline.',
           'caution': caution, 'marinas': kept, 'rampOut': ramp_out}
    path = os.path.join(repo, 'data', 'launches.json')
    json.dump(doc, open(path, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
    print('kept', len(kept), 'marinas;', len(ramp_out), 'ramps with an inlet;', os.path.getsize(path), 'bytes', '%.0fs' % (time.time() - t0))


if __name__ == '__main__':
    main()
