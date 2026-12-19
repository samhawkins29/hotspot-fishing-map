#!/usr/bin/env python3
"""Build data/land.json: major roads and town names drawn over land so the chart's empty land areas
show where you are.

Source: FDOT Transportation Data and Analytics (TDA) open data, statewide and refreshed by FDOT
(https://gis-fdot.opendata.arcgis.com). Florida public records, free to use with no key.
  - Interstates_TDA, US_Routes_TDA, State_Roads_TDA, Toll_Roads_TDA   road lines
  - 2020_and_2021_Population_Estimates_by_City                         incorporated cities with population
    (BEBR estimates); label point = polygon centroid from the service

Plus USGS GNIS (Geographic Names Information System, public domain) for places that are not
incorporated cities: census-designated places (Key Largo, Ponte Vedra Beach) and named communities
and neighborhoods (Mayport, Tavernier). GNIS has no population, so these show only when zoomed in.
  https://prd-tnm.s3.amazonaws.com/StagedProducts/GeographicNames/DomesticNames/DomesticNames_FL_Text.zip

Run from the repo root (needs internet, about 30 s):
    python3 -I tools/build_land.py
Re-run once or twice a year; roads and city lists change slowly.

Output (GeoJSON FeatureCollection, ~1-2 MB, gzipped by Pages):
  roads: {"k": "i" | "t" | "u" | "s", "r": "I-95"}   interstate, toll expressway, US highway, state road
  towns: {"n": "Jacksonville", "p": 970600, "z": 5}  z = zoom the label appears at (bigger towns sooner)
         GNIS places carry "c": 1 (census place, from zoom 9) or "c": 2 (community, from zoom 11) and p = 0
"""
import csv
import io
import json
import math
import re
import os
import sys
import time
import urllib.parse
import urllib.request
import zipfile

GNIS_URL = 'https://prd-tnm.s3.amazonaws.com/StagedProducts/GeographicNames/DomesticNames/DomesticNames_FL_Text.zip'
BASE = 'https://services1.arcgis.com/O1JpcwDW8sjYuddV/ArcGIS/rest/services'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'land.json')
SIMPLIFY_DEG = 0.0003   # ~30 m; finer than a pixel until about zoom 12
DIGITS = 4              # ~11 m


def query(service, params, layer=0, oid='FID'):
    """All features of one layer as a list of ArcGIS JSON features (pages through the 2000 limit)."""
    out, offset = [], 0
    while True:
        p = {'where': '1=1', 'outSR': 4326, 'f': 'json', 'resultOffset': offset, 'resultRecordCount': 2000,
             'orderByFields': oid, **params}  # a fixed order so pages never skip or repeat rows
        url = f'{BASE}/{service}/FeatureServer/{layer}/query?' + urllib.parse.urlencode(p)
        for attempt in range(4):
            try:
                with urllib.request.urlopen(url, timeout=120) as r:
                    d = json.load(r)
                break
            except Exception as e:  # network hiccup: back off and retry
                if attempt == 3:
                    raise
                print(f'  retry {service}: {e}', file=sys.stderr)
                time.sleep(2 ** attempt)
        if 'error' in d:
            raise RuntimeError(f'{service}: {d["error"]}')
        feats = d.get('features', [])
        out += feats
        if not d.get('exceededTransferLimit') or not feats:
            return out
        offset += len(feats)


def lines(service):
    return query(service, {
        'outFields': '*', 'returnGeometry': 'true',
        'maxAllowableOffset': SIMPLIFY_DEG, 'geometryPrecision': DIGITS + 1,
    })


def rnd(path):
    pts, last = [], None
    for x, y in path:
        p = [round(x, DIGITS), round(y, DIGITS)]
        if p != last:
            pts.append(p)
            last = p
    return pts


def route_label(route):
    """'I    95' -> 'I-95', 'US    1' -> 'US 1', 'USA   1' -> 'US 1 Alt', 'SR   A1A' -> 'A1A', 'SR   16' -> 'SR 16'."""
    parts = (route or '').split()
    if len(parts) < 2:
        return (route or '').strip()
    kind, num = parts[0], parts[1]
    if kind == 'I':
        return f'I-{num}'
    if kind == 'US':
        return f'US {num}'
    if kind == 'USA':
        return f'US {num} Alt'
    if kind == 'USB':
        return f'US {num} Bus'
    if kind == 'SR':
        return 'A1A' if num == 'A1A' else f'SR {num}'
    return ' '.join(parts)


def key(a):
    return (a.get('ROADWAY') or '').strip()


def interval(a):
    try:
        return float(a.get('BEGIN_POST') or 0), float(a.get('END_POST') or 0)
    except (TypeError, ValueError):
        return 0.0, 0.0


def covered_share(a, cover):
    """Share of this segment's milepost range that a higher-class road already draws (same FDOT roadway)."""
    b, e = interval(a)
    if e <= b:
        return 0.0
    got = 0.0
    if not key(a):  # no FDOT roadway id: can't tell, so draw it
        return 0.0
    for cb, ce in cover.get(key(a), []):
        got += max(0.0, min(e, ce) - max(b, cb))
    return got / (e - b)


def km(a, b):
    dx = (a[0] - b[0]) * 111.32 * math.cos(math.radians((a[1] + b[1]) / 2))
    return math.hypot(dx, (a[1] - b[1]) * 110.57)


# Names that are campgrounds, trailer parks or plat names, not places anyone steers by.
CLUTTER = re.compile(r'\b(Mobile Home|Mobile Park|Trailer|RV|Campground|Camping|Camp|Resort|Phase \d+|Addition|Residential|'
                     r'Apartments?|Condominiums?|Subdivision|Unit \d+|Estates|Acres|Mobile Manor|Mobile Village)\b', re.I)


def norm(name):
    """Compare names loosely: GNIS writes 'Saint Augustine', FDOT 'St. Augustine'; 'De Funiak' vs 'DeFuniak'."""
    n = name.lower().replace('saint ', 'st ').replace('st. ', 'st ')
    return re.sub(r'[^a-z]', '', n)


def gnis_places():
    """GNIS Florida names: (census-designated places, populated places) as lists of (name, (lon, lat))."""
    with urllib.request.urlopen(GNIS_URL, timeout=180) as r:
        z = zipfile.ZipFile(io.BytesIO(r.read()))
    name = next(n for n in z.namelist() if n.endswith('.txt'))
    rows = csv.DictReader(io.TextIOWrapper(z.open(name), encoding='utf-8-sig'), delimiter='|')
    cdp, pp = [], []
    for row in rows:
        cls, nm = row['feature_class'], row['feature_name'].strip()
        try:
            xy = (float(row['prim_long_dec']), float(row['prim_lat_dec']))
        except ValueError:
            continue
        if not xy[0] or not xy[1] or '(historical)' in nm or CLUTTER.search(nm):
            continue
        if cls == 'Census' and nm.endswith(' Census Designated Place'):
            cdp.append((nm[: -len(' Census Designated Place')], xy))
        elif cls == 'Populated Place':
            pp.append((nm, xy))
    return cdp, pp


def main():
    features = []
    cover = {}  # FDOT roadway id -> milepost ranges already drawn by a higher class

    def add(feats, k, label_fn):
        n = 0
        for f in feats:
            a, g = f['attributes'], f.get('geometry') or {}
            r = label_fn(a)
            for path in g.get('paths', []):
                pts = rnd(path)
                if len(pts) < 2:
                    continue
                features.append({'type': 'Feature', 'properties': {'k': k, 'r': r},
                                 'geometry': {'type': 'LineString', 'coordinates': pts}})
                n += 1
            cover.setdefault(key(a), []).append(interval(a))
        return n

    print('Interstates...')
    print('  ', add(lines('Interstates_TDA'), 'i', lambda a: route_label(a.get('ROUTE'))))

    print('Toll expressways...')
    def toll_label(a):
        name = (a.get('LOCALNAM') or '').strip().upper()
        if 'TPK' in name or 'TURNPIKE' in name:
            return 'Turnpike'
        route = (a.get('ROUTE') or '').strip()
        if route.startswith('SR'):
            return route_label(route)
        return ' '.join(w if w in ('NE', 'NW', 'SE', 'SW') else w.title() for w in name.split())
    tolls = [f for f in lines('Toll_Roads_TDA') if covered_share(f['attributes'], cover) < 0.5]
    # Causeways and parkways with no state route number are local roads: draw them as state roads.
    print('  ', add([f for f in tolls if (f['attributes'].get('ROUTE') or '').strip().startswith('SR')], 't', toll_label))
    print('  ', add([f for f in tolls if not (f['attributes'].get('ROUTE') or '').strip().startswith('SR')], 's', toll_label))

    print('US highways...')
    us = [f for f in lines('US_Routes_TDA') if covered_share(f['attributes'], cover) < 0.5]
    print('  ', add(us, 'u', lambda a: route_label(a.get('ROUTE'))))

    print('State roads...')
    # FDOT's 'F' routes (SR 5F, SR 826F...) are frontage roads beside the main road: leave them out.
    sr = [f for f in lines('State_Roads_TDA')
          if not (f['attributes'].get('ROUTE') or '').strip().endswith('F') and covered_share(f['attributes'], cover) < 0.5]
    print('  ', add(sr, 's', lambda a: route_label(a.get('ROUTE'))))

    print('Towns...')
    towns = {}
    for f in query('2020_and_2021_Population_Estimates_by_City', {
            'outFields': 'place,est2021,census2020', 'returnGeometry': 'false', 'returnCentroid': 'true'}, oid='OBJECTID'):
        a, c = f['attributes'], f.get('centroid')
        name = (a.get('place') or '').split(',')[0].strip()  # 'Islamorada, Village of Islands' -> 'Islamorada'
        if not name or name.upper() == 'UNINCORPORATED' or not c:
            continue
        pop = a.get('est2021') or a.get('census2020') or 0
        base = name.replace(' (part)', '')
        t = towns.setdefault(base, {'pop': 0, 'best': -1, 'xy': None})
        t['pop'] += pop
        if pop > t['best']:  # label the bigger part of a town split across counties
            t['best'], t['xy'] = pop, (c['x'], c['y'])
    for name, t in towns.items():
        p = t['pop']
        z = 5 if p >= 100000 else 6 if p >= 25000 else 7 if p >= 8000 else 8 if p >= 2000 else 9
        features.append({'type': 'Feature', 'properties': {'n': name, 'p': p, 'z': z},
                         'geometry': {'type': 'Point', 'coordinates': [round(t['xy'][0], DIGITS), round(t['xy'][1], DIGITS)]}})
    print('  ', len(towns))

    print('GNIS places...')
    placed = [(n, t['xy']) for n, t in towns.items()]

    def near_same(nm, xy, lst, dist):
        k = norm(nm)
        return any(norm(n) == k and km(xy, q) < dist for n, q in lst)

    def near_any(xy, lst, dist):
        return any(km(xy, q) < dist for _, q in lst)

    try:
        cdp, pp = gnis_places()
    except Exception as e:  # keep the old file rather than write one missing most place names
        sys.exit(f'GNIS download failed ({e}); data/land.json left unchanged. Try again later.')
    n_cdp = n_pp = 0
    for nm, xy in cdp:
        if near_same(nm, xy, placed, 15):
            continue
        # The populated-place point of the same name is the town center; the CDP point is the middle of its area.
        center = next((q for n, q in pp if norm(n) == norm(nm) and km(xy, q) < 12), xy)
        features.append({'type': 'Feature', 'properties': {'n': nm, 'p': 0, 'z': 9, 'c': 1},
                         'geometry': {'type': 'Point', 'coordinates': [round(center[0], DIGITS), round(center[1], DIGITS)]}})
        placed.append((nm, center))
        n_cdp += 1
    for nm, xy in pp:
        # skip names already labeled nearby, and anything right on top of another label
        if near_same(nm, xy, placed, 12) or near_any(xy, placed, 0.4):
            continue
        features.append({'type': 'Feature', 'properties': {'n': nm, 'p': 0, 'z': 11, 'c': 2},
                         'geometry': {'type': 'Point', 'coordinates': [round(xy[0], DIGITS), round(xy[1], DIGITS)]}})
        placed.append((nm, xy))
        n_pp += 1
    print(f'   {n_cdp} census places, {n_pp} communities')

    fc = {'type': 'FeatureCollection',
          'source': 'FDOT Transportation Data and Analytics open data (roads, cities; population: BEBR estimates via FDOT); USGS GNIS (other places)',
          'built': time.strftime('%Y-%m-%d'),
          'features': features}
    tmp = OUT + '.tmp'
    with open(tmp, 'w') as fh:
        json.dump(fc, fh, separators=(',', ':'))
    os.replace(tmp, OUT)
    print(f'Wrote {OUT}: {len(features)} features, {os.path.getsize(OUT) / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
