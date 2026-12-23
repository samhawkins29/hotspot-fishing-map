#!/usr/bin/env python3
"""Put NOAA's reef survey traps off east Florida at their exact positions, with what was caught at each.

    python3 -I tools/exact_reefs_2026_12/add_exact_reefs.py SEFIS_Effort_2010-2022.csv fl_regulated_areas.geojson

The CSV is in NCEI Accession 0277676 (SEFIS trap and camera effort, 2010-2022):
https://www.ncei.noaa.gov/archive/archive-management-system/OAS/bin/prd/jquery/download/277676.1.1.tar.gz
Catches come from the same survey on FWC's server (SEAMAP_SA 2016, 2017, 2019, 2021, 2022), which rounds positions to
about 1 km; its EVENTNAME is NOAA's PCG, so each catch gets its real position.

fl_regulated_areas.geojson (project files, structures/) holds the official closed and regulated areas: spots inside one say so,
like every other structure. Snapper-grouper fishing is not allowed in the North Florida MPA and the Oculina closed area.

data/structures.json: adds one `survey_reef_exact` point per reef (sets within SAME_REEF_NM of each other) where a reef
fish was caught or NOAA marked reef habitat, and drops the old rounded points those replace. Refuses to run twice.
"""
import collections, csv, json, math, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools'))
from add_wfs_hardbottom import DepthGrid, dm, inside  # noqa: E402

SERVER = 'https://gis.myfwc.com/hosting/rest/services/SEAMAP/SEAMAP_SA_{}/MapServer/{}/query?'
CATCH_LAYER = {2016: 4, 2017: 4, 2019: 19, 2021: 19, 2022: 19}
SOURCE = 'NOAA SEFIS reef fish survey, exact trap positions (NCEI 0277676)'
SAME_REEF_NM = 0.08
FT = 3.28084
# fish that live on reef or hard bottom: catching one means the trap was on or beside it
REEF_FISH = {
    'LUTJANUS CAMPECHANUS': 'red snapper', 'RHOMBOPLITES AURORUBENS': 'vermilion snapper', 'CENTROPRISTIS STRIATA': 'black sea bass',
    'BALISTES CAPRISCUS': 'gray triggerfish', 'PAGRUS PAGRUS': 'red porgy', 'LUTJANUS SYNAGRIS': 'lane snapper', 'LUTJANUS GRISEUS': 'gray snapper',
    'LUTJANUS ANALIS': 'mutton snapper', 'EPINEPHELUS MORIO': 'red grouper', 'MYCTEROPERCA PHENAX': 'scamp', 'MYCTEROPERCA MICROLEPIS': 'gag',
    'SERIOLA DUMERILI': 'greater amberjack', 'SERIOLA RIVOLIANA': 'almaco jack', 'HAEMULON PLUMIERII': 'white grunt', 'HAEMULON PLUMIERI': 'white grunt',
    'HAEMULON AUROLINEATUM': 'tomtate (bait)', 'CENTROPRISTIS OCYURUS': 'bank sea bass', 'CEPHALOPHOLIS CRUENTATA': 'graysby', 'EPINEPHELUS ADSCENSIONIS': 'rock hind',
}


def catches(year):
    out, start = collections.defaultdict(set), 0
    while True:
        q = urlencode({'where': '1=1', 'outFields': 'EVENTNAME,SPECIESSCIENTIFICNAME,NUMBERTOTAL', 'returnGeometry': 'false', 'f': 'json',
                       'orderByFields': 'OBJECTID', 'resultOffset': start, 'resultRecordCount': 1000})
        page = json.load(urlopen(SERVER.format(year, CATCH_LAYER[year]) + q, timeout=60))['features']
        if not page:
            return out
        start += len(page)
        for a in (f['attributes'] for f in page):
            fish = REEF_FISH.get(str(a['SPECIESSCIENTIFICNAME'] or '').strip().upper())
            if fish and (a['NUMBERTOTAL'] or 0) > 0:
                out[a['EVENTNAME']].add(fish)


def stations(year):
    """Every trap set FWC lists that year, with or without fish."""
    out, start = set(), 0
    while True:
        q = urlencode({'where': '1=1', 'outFields': 'EVENTNAME', 'returnGeometry': 'false', 'f': 'json',
                       'orderByFields': 'OBJECTID', 'resultOffset': start, 'resultRecordCount': 1000})
        page = json.load(urlopen(SERVER.format(year, CATCH_LAYER[year] - 1) + q, timeout=60))['features']
        if not page:
            return out
        start += len(page)
        out |= {f['attributes']['EVENTNAME'] for f in page}


def nm(a, b):
    return math.hypot((a[0] - b[0]) * 60, (a[1] - b[1]) * 60 * math.cos(math.radians(a[0])))


def read_areas(path):
    out = []
    for f in json.loads(Path(path).read_text(encoding='utf-8'))['features']:
        p, g = f['properties'], f['geometry']
        if p['name'].startswith('Florida Keys National Marine Sanctuary'):
            continue
        out.append((p, [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']))
    return out


def area_notes(areas, lon, lat):
    """Same fields as the other structures; the area that bans fishing for reef fish speaks first."""
    hits = [p for p, polys in areas if any(inside((lon, lat), [[q[:2] for q in ring] for ring in poly]) for poly in polys)]
    if not hits:
        return {}
    top = sorted(hits, key=lambda p: (not p.get('no_take'), not p['restriction_summary'].startswith('No fishing')))[0]
    start = 'NO-TAKE / CLOSED: ' if top.get('no_take') else 'Regulated area: '
    return {'regulated_areas': [p['name'] for p in hits], 'regulation_note': f"{start}{top['name']}. {top['restriction_summary']} Check current rules before fishing."}


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    path = ROOT / 'data' / 'structures.json'
    st = json.loads(path.read_text(encoding='utf-8'))
    if any(f['properties']['structure_type'] == 'survey_reef_exact' for f in st['features']):
        sys.exit('data/structures.json already has the exact reefs; not adding twice.')
    with ThreadPoolExecutor(5) as pool:
        caught = {}
        for c in pool.map(catches, CATCH_LAYER):
            caught.update(c)
        caught_sets = set().union(*pool.map(stations, CATCH_LAYER))

    sets, empty = [], []
    for r in csv.DictReader(open(sys.argv[1], encoding='utf-8-sig')):
        if r['Trap_Valid_Boat'] != 'Yes' or not r['Start_Latitude'] or not r['Start_Longitude']:
            continue
        lat, lon = float(r['Start_Latitude']), float(r['Start_Longitude'])
        if not (24 < lat < 30.75 and -81.6 < lon < -79):
            continue
        year, fish = int(r['Year']), caught.get(r['PCG'], set())
        published = year in CATCH_LAYER and r['PCG'] in caught_sets
        if not fish and r['Habitat'].upper() != 'TRUE':
            if published:
                empty.append((lat, lon))
        else:
            sets.append({'at': (lat, lon), 'year': year, 'ft': float(r['Start_Depth']) * FT if r['Start_Depth'] else None,
                         'fish': fish, 'known': published})
    # one point per reef, starting from the best catches
    reefs = []
    for s in sorted(sets, key=lambda s: (-len(s['fish'] - {'tomtate (bait)'}), s['at'])):
        home = next((r for r in reefs if abs(r[0]['at'][0] - s['at'][0]) < 0.002 and nm(r[0]['at'], s['at']) <= SAME_REEF_NM), None)
        home.append(s) if home else reefs.append([s])

    old = [f for f in st['features'] if f['properties']['structure_type'] == 'survey_hardbottom_station']
    covered = lambda f: any(abs(r[0]['at'][0] - f['geometry']['coordinates'][1]) <= 0.0055 and abs(r[0]['at'][1] - f['geometry']['coordinates'][0]) <= 0.0055 for r in reefs)
    gone = {f['properties']['id'] for f in old if covered(f)}
    next_id = max(int(f['properties']['id'].split('-')[1]) for f in st['features']) + 1
    st['features'] = [f for f in st['features'] if f['properties']['id'] not in gone]
    grid, areas = DepthGrid(), read_areas(sys.argv[2])
    for reef in sorted(reefs, key=lambda r: r[0]['at']):
        lat, lon = reef[0]['at']
        years = sorted({s['year'] for s in reef})
        when = f'{years[0]}-{years[-1]}' if len(years) > 1 else str(years[0])
        known = [s for s in reef if s['known']]
        total = len(known) + sum(abs(e[0] - lat) < 0.002 and nm(e, (lat, lon)) <= SAME_REEF_NM for e in empty)
        n = collections.Counter(f for s in known for f in s['fish'])
        what = ', '.join(f'{f} ({k})' if total > 1 else f for f, k in sorted(n.items(), key=lambda x: (x[0].startswith('tomtate'), -x[1], x[0])))
        text = f'NOAA reef survey trap spot, {when}. Exact trap position.'
        if what:
            text += f" Caught here{f', out of {total} trap sets with a published catch' if total > 1 else ''}: {what}. Traps catch fish of any size."
        elif total:
            text += f" The crew marked reef here, but {f'none of {total} trap sets' if total > 1 else 'the one trap set'} with a published catch held a reef fish."
        else:
            text += ' The crew marked reef here, but its catch is not published.'
        feet = [s['ft'] for s in reef if s['ft']]
        est = grid.depth(lon, lat)
        props = {'id': f'FLS-{next_id:05d}', 'name': 'Survey-confirmed hard bottom', 'category': 'natural_bottom', 'structure_type': 'survey_reef_exact',
                 'description': text, 'depth_ft': round(sum(feet) / len(feet)) if feet else est, 'depth_source': 'survey depth' if feet else 'estimated from the app depth grid (~500 m)',
                 'depth_est_ft': est, 'dist_shore_nm': grid.dist_shore_nm(lon, lat, 160), 'lat_dm': dm(lat, 'N', 'S'), 'lon_dm': dm(lon, 'E', 'W'),
                 'survey_years': [years[0], years[-1]], 'sources': [SOURCE], 'confidence': 'high'}
        props.update(area_notes(areas, lon, lat))
        st['features'].append({'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [round(lon, 5), round(lat, 5)]}, 'properties': props})
        next_id += 1
    st['metadata']['count'] = len(st['features'])
    path.write_text(json.dumps(st, separators=(',', ':'), ensure_ascii=False), encoding='utf-8')
    print(f"{len(sets)} sets -> {len(reefs)} exact reefs, {len(gone)} of {len(old)} rounded points replaced, {len(st['features'])} structures")


if __name__ == '__main__':
    main()
