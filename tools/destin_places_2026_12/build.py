#!/usr/bin/env python3
"""Fetch the places off Destin that the map did not have, into places.json next to this file.

    python3 tools/destin_places_2026_12/build.py fl_regulated_areas.geojson     (needs numpy)

1. Okaloosa County's fish buoys (FADs): name and position from NOAA's chart data (ENC Direct, approach and coastal charts).
2. SS United States: position and depths from Okaloosa County's release of Nov 12, 2026 (typed below).
3. NOAA reef cameras 1995-2017 (SEAMAP Reef Fish Survey, Gulf of Mexico Data Atlas): one point per reef in the Panhandle where a
   camera saw at least one of six reef fish. The survey films natural reefs, banks and ledges. No date or depth per camera is published.
   Places where fishing is closed all year (Madison-Swanson) are left out, and so are reefs with none of the six fish.

fl_regulated_areas.geojson is in the project files (structures/). apply.py puts places.json in the app.
"""
import collections, json, math, os, sys
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlencode
from urllib.request import urlopen

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
sys.path[:0] = [os.path.join(ROOT, 'tools'), os.path.join(ROOT, 'tools', 'exact_reefs_2026_12')]
from add_exact_reefs import area_notes, read_areas, SAME_REEF_NM  # noqa: E402
from add_wfs_hardbottom import DepthGrid, dm  # noqa: E402
from bathy import Bathy  # noqa: E402

ENC = 'https://gis.charttools.noaa.gov/arcgis/rest/services/encdirect/{}/MapServer/{}/query?'
ATLAS = 'https://services2.arcgis.com/C8EMgrsFcRFL6LrL/arcgis/rest/services/Occurrence_of_{}_in_the_Gulf_of_Mexico_2019/FeatureServer/0/query?'
FISH = {'Red_Snapper': 'red snapper', 'Vermilion_Snapper': 'vermilion snapper', 'Lane_Snapper': 'lane snapper', 'Gag_Grouper': 'gag',
        'Red_Grouper': 'red grouper', 'Gray_Triggerfish': 'gray triggerfish'}
DEPTH_SRC = 'estimated from NOAA depth surveys (~200 yd)'
fine, coarse = Bathy(), DepthGrid()


def get(url, **q):
    return json.load(urlopen(url + urlencode(q), timeout=90))


def point(pid, name, category, kind, lon, lat, text, **more):
    est = int(fine.depth(lon, lat)) or None
    p = {'id': pid, 'name': name, 'category': category, 'structure_type': kind, 'description': text, 'depth_ft': est, 'depth_source': DEPTH_SRC,
         'depth_est_ft': est, 'dist_shore_nm': coarse.dist_shore_nm(lon, lat, 200), 'lat_dm': dm(lat, 'N', 'S'), 'lon_dm': dm(lon, 'E', 'W')}
    p.update(more)
    return {'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [round(lon, 5), round(lat, 5)]}, 'properties': {k: v for k, v in p.items() if v is not None}}


def fads():
    got = {}
    for svc, layer in (('enc_coastal', 7), ('enc_approach', 10)):  # the more detailed chart last, so it wins
        for f in get(ENC.format(svc, layer), where="OBJNAM LIKE '%FAD%'", geometry='-88.5,28.5,-85,30.6', geometryType='esriGeometryEnvelope', inSR=4326,
                     outFields='OBJNAM,SORDAT,DSNM', outSR=4326, f='geojson')['features']:
            got[int(f['properties']['OBJNAM'].split()[-1])] = f
    out = []
    for n, f in sorted(got.items()):
        (lon, lat), p = f['geometry']['coordinates'], f['properties']
        deep = n <= 8
        out.append(point(f'DES-FAD-{n:02d}', f'Okaloosa FAD {n}', 'fish_buoy', 'fish_buoy', lon, lat,
            f"Yellow lighted buoy that Okaloosa County anchored in {'deep water' if deep else 'December 2025'} to gather fish. It swings on its anchor line"
            f"{', about 500 ft either way' if deep else ''}. Buoys do break loose, so check it is there before you count on it.{' The chart entry is from January 2021.' if deep else ''} Don't tie up to it.",
            chart_source_date=p['SORDAT'], sources=['NOAA ENC (nautical chart)', 'Okaloosa County FAD network (Get The Coast, Oct 7, 2022)' if deep else 'Okaloosa County FAD network (Get The Coast, Dec 29, 2025)'],
            source_ids=['ENC:' + p['DSNM']], confidence='high'))
    return out


def big_u():
    return point('DES-SSUS', 'SS United States', 'artificial_reef', 'vessel', -(86 + 46.755 / 60), 30 + 7.148 / 60,
        "990 ft ocean liner, sunk by Okaloosa County on November 11, 2026. It sits upright. The top decks are about 60 ft down. Divers use it, so look for dive flags and boats on the site.",
        material="Steel ship 990'", depth_ft=180, depth_source='Okaloosa County', relief_ft=120, deploy_date='11/11/2026', county='Okaloosa', coast='Gulf', jurisdiction='Federal',
        sources=['Okaloosa County release, Nov 12, 2026 (myokaloosa.com)'], confidence='high')


def cameras(name):
    out, start = [], 0
    while True:
        page = get(ATLAS.format(name), where="SURVEY='SEAMAP Reef Fish Survey'", outFields='LON,LAT,OCCURRENCE', returnGeometry='false', f='json',
                   orderByFields='OBJECTID', resultOffset=start, resultRecordCount=2000)['features']
        if not page:
            return out
        start += len(page)
        out += [(round(float(f['attributes']['LAT']), 4), round(float(f['attributes']['LON']), 4), int(f['attributes']['OCCURRENCE'])) for f in page]


def nm(a, b):
    return math.hypot((a[0] - b[0]) * 60, (a[1] - b[1]) * 60 * math.cos(math.radians(a[0])))


def reefs(areas):
    rules = json.load(open(os.path.join(ROOT, 'data', 'hotspot-rules.json'), encoding='utf-8'))
    pan = next(r for r in rules['regions'] if r['id'] == 'PAN')
    boxes = [pan['bbox']] + pan.get('more_boxes', []) + [[-88.2, 29.35, -87.65, 30.2]]  # and the reefs just off the Alabama line, a run from Pensacola
    here = lambda q: any(w <= q[1] <= e and s <= q[0] <= n for w, s, e, n in boxes)
    with ThreadPoolExecutor(6) as pool:
        got = dict(zip(FISH.values(), pool.map(cameras, FISH)))
    drops = []
    for each in zip(*got.values(), strict=True):
        assert len({e[:2] for e in each}) == 1, 'the layers list their stations in different orders'
        if here(each[0]):
            drops.append((each[0][:2], [f for f, e in zip(got, each) if e[2]]))
    groups = []
    for at, fish in sorted((d for d in drops if d[1]), key=lambda d: (-len(d[1]), d[0])):
        if not any(nm(g, at) <= SAME_REEF_NM for g in groups):
            groups.append(at)
    out, shut = [], 0
    for lat, lon in sorted(groups):
        note = area_notes(areas, lon, lat)
        if note.get('regulation_note', '').startswith('NO-TAKE'):
            shut += 1
            continue
        near = [f for at, f in drops if nm(at, (lat, lon)) <= SAME_REEF_NM]
        n = collections.Counter(x for f in near for x in f)
        what = ', '.join(f'{f} ({k})' if len(near) > 1 else f for f, k in sorted(n.items(), key=lambda x: (-x[1], x[0])))
        area = (note.get('regulated_areas') or [''])[0].removesuffix(' HAPC')
        out.append(point(f'DES-CAM-{len(out) + 1:04d}', f'{area} survey spot' if area else 'Survey-confirmed hard bottom', 'natural_bottom', 'survey_reef_camera', lon, lat,
            f"Natural reef filmed by NOAA's reef fish survey between 1995 and 2017, at the spot the camera went down. Seen here{f', out of {len(near)} cameras' if len(near) > 1 else ''}: {what}. "
            'The survey counts fish of any size, and we have its records for six kinds only.',
            survey_years=[1995, 2017], sources=['NOAA SEAMAP Reef Fish Survey cameras (Gulf of Mexico Data Atlas)'], confidence='high', **note))
    print(len(drops), 'cameras,', sum(bool(d[1]) for d in drops), 'with one of the six fish,', len(out), 'reefs kept,', shut, 'in water closed to fishing')
    return out


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    places = fads() + [big_u()] + reefs(read_areas(sys.argv[1]))
    with open(os.path.join(HERE, 'places.json'), 'w', encoding='utf-8') as f:
        json.dump({'note': 'Built by build.py, put in the app by apply.py. Do not edit by hand.', 'features': places}, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    print(collections.Counter(p['properties']['structure_type'] for p in places))
