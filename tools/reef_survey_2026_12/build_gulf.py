#!/usr/bin/env python3
"""Pack NOAA's Gulf reef fish camera survey into dev/reef-survey/gulf.json.gz for dev/reef-survey-check.mjs.

    python3 -I tools/reef_survey_2026_12/build_gulf.py

SEAMAP Reef Fish Survey 1995-2017 from the NOAA Gulf of Mexico Data Atlas: camera positions, and mean fish
count per camera drop in 10-minute squares. Kept: Florida Gulf squares (east of 87.6 W) with 5+ drops.
"""
import gzip, json, os
from urllib.parse import urlencode
from urllib.request import urlopen

BASE = 'https://services2.arcgis.com/C8EMgrsFcRFL6LrL/arcgis/rest/services/'
SURVEY = 'SEAMAP_Reef_Fish_Surveys_in_the_Gulf_of_Mexico_2019'
FISH = {
    'gag': 'Gag_Grouper_from', 'red_grouper': 'Red_Grouper_from', 'red_snapper': 'Red_Snapper_from',
    'lane_snapper': 'Lane_Snapper_from', 'vermilion_snapper': 'Vermilion_Snapper', 'gray_triggerfish': 'Gray_Triggerfish',
}
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'dev', 'reef-survey', 'gulf.json.gz')


def rows(service):
    out = []
    while True:
        q = urlencode({'where': '1=1', 'outFields': '*', 'returnGeometry': 'false', 'f': 'json',
                       'orderByFields': 'OBJECTID', 'resultOffset': len(out), 'resultRecordCount': 1000})
        page = json.load(urlopen(f'{BASE}{service}/FeatureServer/0/query?{q}', timeout=60))['features']
        out += [f['attributes'] for f in page]
        if len(page) < 1000:
            return out


grids = {f: rows(f'Relative_Abundance_of_{name}_Reef_Fish_Surveys_in_the_Gulf_of_Mexico_2019') for f, name in FISH.items()}
squares = {g['GRIDID']: {'lon': g['LON_GRIDC'], 'lat': g['LAT_GRIDC'], 'drops': g['N'], 'at': []} for g in grids['gag']}
for c in rows(SURVEY):
    if c['LON'] <= -87.6 or c['LAT'] >= 31:
        continue
    near = min(squares.values(), key=lambda s: max(abs(s['lon'] - c['LON']), abs(s['lat'] - c['LAT'])))
    near['at'].append([round(c['LON'], 3), round(c['LAT'], 3)])
keep = [i for i, s in squares.items() if s['at'] and s['drops'] >= 5]
count = {f: {r['GRIDID']: r['CATCH'] for r in g} for f, g in grids.items()}
data = [{'at': squares[i]['at'], 'count': {f: round(count[f][i], 4) for f in FISH}} for i in keep]
with open(OUT, 'wb') as f:
    f.write(gzip.compress(json.dumps(data, separators=(',', ':')).encode(), 9, mtime=0))
print(len(data), 'squares,', sum(len(d['at']) for d in data), 'camera drops')
