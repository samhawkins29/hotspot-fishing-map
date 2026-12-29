#!/usr/bin/env python3
"""Boat ramps and marinas off Alabama, Mississippi, Louisiana and Texas, with the run by water to each pass in passes.json.

    python3 -I tools/gulf_ramps_2026_12/collect.py RAW_DIR WATER_REPO      writes launches.json next to this file

RAW_DIR: the downloads are kept there. WATER_REPO: a checkout that has data/water and data/west/water (docs/WEST.md).
Needs numpy, pillow, scipy, scikit-image. About a minute. Fishing aid only, not for navigation: the map knows no bridge heights and no channel depths.

Texas and Alabama ramps: the states' own lists. Names for Texas, and everything for Mississippi and Louisiana: NOAA's
"US Recreational Facilities" service. Contact names and phone numbers in it are not kept.
A ramp or marina is kept when it reaches a usable pass within MAX_NM by water, which also leaves the freshwater ones out.
"""
import json, math, os, re, sys, urllib.parse, urllib.request

import numpy as np
from skimage.graph import MCP_Geometric

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import build_ramps as B  # noqa: E402

NOAA = 'https://services2.arcgis.com/C8EMgrsFcRFL6LrL/arcgis/rest/services/US_Recreational_Facilities/FeatureServer/{}'
TPWD = 'https://services1.arcgis.com/1mtXwieMId59thmg/arcgis/rest/services/BoatRamps_Public/FeatureServer/0'
LAYERS = {'AL_marinas': 1, 'LA_marinas': 5, 'LA_ramps': 6, 'MS_marinas': 7, 'MS_ramps': 8, 'TX_marinas': 9, 'TX_names': 10}
MAX_NM, MAX_OUT, EXTRA_NM = 40.0, 3, 25.0   # as in tools/build_launches.py
SAME_M = 150
YEAR = {'AL': '2023', 'MS': 'about 2005', 'LA': None, 'TX': '2025'}


def get(url, path):
    if not os.path.exists(path):
        out = []
        while True:
            q = urllib.parse.urlencode({'where': '1=1', 'outFields': '*', 'outSR': 4326, 'f': 'json', 'resultOffset': len(out), 'resultRecordCount': 1000})
            with urllib.request.urlopen(f'{url}/query?{q}', timeout=60) as r: got = json.load(r)['features']
            out += got
            if len(got) < 1000: break
        json.dump(out, open(path, 'w'))
    return [f for f in json.load(open(path)) if f.get('geometry')]


def metres(a, b):
    return math.hypot((a[0] - b[0]) * 110570, (a[1] - b[1]) * 111320 * math.cos(math.radians(a[0])))


def tidy(s):
    s = re.sub(r'\s+', ' ', str(s or '')).strip()
    return s if s not in ('', '-', 'None') else None


def places(raw):
    L = {k: get(NOAA.format(i), os.path.join(raw, k + '.json')) for k, i in LAYERS.items()}
    out = []

    def add(kind, st, name, f, src, **more):
        out.append({'kind': kind, 'state': st, 'name': name, 'lat': round(f['geometry']['y'], 5), 'lon': round(f['geometry']['x'], 5), 'src': src, **{k: v for k, v in more.items() if v is not None}})
    for r in json.load(open(os.path.join(HERE, 'alabama.json')))['ramps']:
        if not r['kayak_only']: out.append({'kind': 'ramp', 'src': 'adcnr', 'year': YEAR['AL'], **{k: v for k, v in r.items() if v is not None and k not in ('kayak_only',)}})
    for f in L['MS_ramps']: add('ramp', 'MS', tidy(f['attributes']['name']), f, 'noaa_rec', year=YEAR['MS'], city=tidy(f['attributes']['city']))
    for f in L['LA_ramps']:
        a = f['attributes']
        add('ramp', 'LA', None, f, 'noaa_rec', year=str(a['date'])[:4], parish=tidy(a['parish']), water=tidy(a['waterway']), where=tidy(a['descriptio']), note=tidy(a['comment']),
            lights={'Public Lighting': True, 'None Available': False}.get(a['lighting']), semi_private=a['usetype'] == 'Semi-Private' or None)
    names = [((f['geometry']['y'], f['geometry']['x']), tidy(f['attributes']['name'])) for f in L['TX_names']]
    for f in get(TPWD, os.path.join(raw, 'TX_ramps.json')):
        at = (f['geometry']['y'], f['geometry']['x'])
        if at[0] > 30.3 or at[1] < -98: continue
        near = min(((metres(at, p), n) for p, n in names), default=(9e9, None))
        add('ramp', 'TX', near[1] if near[0] < SAME_M else None, f, 'tpwd', year=YEAR['TX'], water=tidy(f['attributes']['AccessTypeDescription']))
    for st in ('AL', 'LA', 'MS', 'TX'):
        for f in L[st + '_marinas']: add('marina', st, tidy(f['attributes']['name']), f, 'noaa_rec', city=tidy(f['attributes'].get('city')))
    return out


def water(repo, west):
    """The routing grid of one half of the map."""
    B.WEST, B.EAST = (-98.5, -88.5) if west else (-88.5, -78.5)
    if not west: return B.load_water(repo)
    tmp = os.path.join(repo, 'data', 'west')          # load_water reads REPO/data/water
    link = os.path.join(tmp, 'data')
    if not os.path.exists(link): os.symlink('.', link)
    try: return B.load_water(tmp)
    finally: os.unlink(link)


def main():
    raw, repo = sys.argv[1:3]
    os.makedirs(raw, exist_ok=True)
    P = [p for p in json.load(open(os.path.join(HERE, 'passes.json')))['passes'] if p['use']]
    allp = places(raw)
    # both halves side by side, so a boat in Mississippi Sound can cross the line between them
    w, e = water(repo, True), water(repo, False)
    B.WEST = -98.5
    grid = np.concatenate([w, e[:, :1100]], axis=1)
    k = 60 / B.R
    dist, snap = {}, [B.snap_to_water(grid, x['lat'], x['lon']) for x in allp]
    for p in P:
        r, c = int((B.NORTH - p['lat']) * B.R), int((p['lon'] + 98.5) * B.R)
        assert grid[r, c], p['id'] + ' is not on water'
        r0, c0 = max(0, r - 700), max(0, c - 800)
        sub = grid[r0:r + 700, c0:c + 800]
        d, _ = MCP_Geometric(np.where(sub, 1.0, -1.0), sampling=(k, k * math.cos(math.radians(p['lat'])))).find_costs([(r - r0, c - c0)])
        for i, s in enumerate(snap):
            if s and r0 <= s[0] < r0 + sub.shape[0] and c0 <= s[1] < c0 + sub.shape[1]:
                v = d[s[0] - r0, s[1] - c0] + s[2]
                if v <= MAX_NM: dist.setdefault(i, []).append([p['id'], round(float(v), 1)])
    keep, lost = [], {}
    for i, x in enumerate(allp):
        o = sorted(dist.get(i, []), key=lambda v: v[1])
        o = [v for v in o if v[1] <= o[0][1] + EXTRA_NM][:MAX_OUT] if o else []
        if o: keep.append({**x, 'out': o})
        else: lost[x['kind'], x['state']] = lost.get((x['kind'], x['state']), 0) + 1
    # the same place twice in one list
    done = []
    for x in keep:
        if not any(y['kind'] == x['kind'] and metres((x['lat'], x['lon']), (y['lat'], y['lon'])) < 40 for y in done): done.append(x)
    json.dump({'built': '2026-12-29', 'sources': {
        'adcnr': 'Alabama Department of Conservation and Natural Resources, Coastal Alabama Boating Access (Feb 2023)',
        'tpwd': 'Texas Parks and Wildlife, public boat ramps (last edited July 2025); names from NOAA',
        'noaa_rec': 'NOAA, US Recreational Facilities (loaded 2023; Louisiana ramps visited 1999 to 2002, Mississippi from an older state list)'}, 'places': done},
        open(os.path.join(HERE, 'launches.json'), 'w'), indent=0, ensure_ascii=False)
    n = {}
    for x in done: n[x['kind'], x['state']] = n.get((x['kind'], x['state']), 0) + 1
    print('kept', n, '\nleft out (no pass within 40 nm by water)', lost, '\nsame place twice', len(keep) - len(done))
    by = {}
    for x in done: by[x['out'][0][0]] = by.get(x['out'][0][0], 0) + 1
    print('nearest pass', by)


if __name__ == '__main__':
    main()
