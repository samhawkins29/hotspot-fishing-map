#!/usr/bin/env python3
"""Pack NOAA's Gulf reef fish stations into dev/reef-survey/gulf-stations.json.gz.

    python3 -I tools/gulf_reef_2026_12/build_stations.py

Source: NOAA Gulf of Mexico Data Atlas "Occurrence of <fish>" layers, which say for every survey station whether the
fish was there. Kept: Florida side (east of 87.6 W, north of 23.8 N) of the SEAMAP reef fish cameras (1995-2017, used in
the score) and the NMFS bottom longline (2001-2018, only for testing). The layers give no date or depth per station.
"""
import gzip, json, os
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlencode
from urllib.request import urlopen

BASE = 'https://services2.arcgis.com/C8EMgrsFcRFL6LrL/arcgis/rest/services/'
FISH = {'gag': 'Gag_Grouper', 'lane_snapper': 'Lane_Snapper', 'red_grouper': 'Red_Grouper',
        'red_snapper': 'Red_Snapper', 'vermilion_snapper': 'Vermilion_Snapper'}
SURVEYS = {'camera': 'SEAMAP Reef Fish Survey', 'longline': 'NMFS Bottom Longline Survey'}
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'dev', 'reef-survey', 'gulf-stations.json.gz')


def stations(name):
    """{ survey: [(lat, lon, caught)] } in the server's order, which is the same for every fish."""
    out, start = {k: [] for k in SURVEYS}, 0
    while True:
        q = urlencode({'where': '1=1', 'outFields': 'LON,LAT,OCCURRENCE,SURVEY', 'returnGeometry': 'false', 'f': 'json',
                       'orderByFields': 'OBJECTID', 'resultOffset': start, 'resultRecordCount': 2000})
        page = json.load(urlopen(f'{BASE}Occurrence_of_{name}_in_the_Gulf_of_Mexico_2019/FeatureServer/0/query?{q}', timeout=60))['features']
        if not page:
            return out
        start += len(page)
        for a in (f['attributes'] for f in page):
            for k, survey in SURVEYS.items():
                if a['SURVEY'] == survey:
                    out[k].append((round(float(a['LAT']), 4), round(float(a['LON']), 4), int(a['OCCURRENCE'])))


with ThreadPoolExecutor(5) as pool:
    got = dict(zip(FISH, pool.map(stations, FISH.values())))
data = {'source': 'NOAA Gulf of Mexico Data Atlas, Occurrence layers (SEFSC): SEAMAP reef fish cameras 1995-2017, NMFS bottom longline 2001-2018'}
for k in SURVEYS:
    fish = [f for f in FISH if got[f][k]]
    rows = []
    for each in zip(*(got[f][k] for f in fish), strict=True):
        lat, lon = each[0][:2]
        assert all(e[:2] == (lat, lon) for e in each), 'the layers list their stations in different orders'
        if lon > -87.6 and lat > 23.8:
            rows.append([lat, lon, [i for i, e in enumerate(each) if e[2]]])
    data[k] = {'fish': fish, 'rows': rows}
    print(k, len(rows), 'stations', fish)
with open(OUT, 'wb') as f, gzip.GzipFile(fileobj=f, mode='wb', mtime=0) as z:
    z.write(json.dumps(data, separators=(',', ':')).encode())
