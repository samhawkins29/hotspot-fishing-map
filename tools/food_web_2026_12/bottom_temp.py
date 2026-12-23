#!/usr/bin/env python3
"""Share of SERFS trap sets that caught each fish, by bottom water temperature (the figures on the fish cards).

    python3 -I tools/food_web_2026_12/bottom_temp.py

Reads the trap tables from FWC's public server (about a minute). East Florida south of 31 N, 60-200 ft. Needs pandas.
"""
import json, urllib.request
from concurrent.futures import ThreadPoolExecutor
import pandas as pd

BASE = 'https://gis.myfwc.com/hosting/rest/services/SEAMAP/SEAMAP_SA_%d/MapServer'
YEARS = (2016, 2017, 2019, 2021, 2022)
FISH = {'LUTJANUS CAMPECHANUS': 'red snapper', 'RHOMBOPLITES AURORUBENS': 'vermilion snapper', 'BALISTES CAPRISCUS': 'gray triggerfish',
        'PAGRUS PAGRUS': 'red porgy', 'CENTROPRISTIS STRIATA': 'black sea bass', 'HAEMULON AUROLINEATUM': 'tomtate'}


def get(url):
    for attempt in range(4):
        try:
            return json.load(urllib.request.urlopen(url, timeout=90))
        except OSError:
            if attempt == 3:
                raise


def table(year, layer):
    rows = []
    while True:
        page = get(f'{BASE % year}/{layer}/query?where=1%3D1&outFields=*&f=json&returnGeometry=false&resultOffset={len(rows)}'
                   '&resultRecordCount=1000&orderByFields=OBJECTID')
        got = [x['attributes'] for x in page.get('features', [])]
        rows += got
        if not got or not page.get('exceededTransferLimit', len(got) == 1000):
            d = pd.DataFrame(rows)
            d.columns = [c.upper() for c in d.columns]
            d = d.rename(columns={'GEARNNAME': 'GEARNAME'})
            return d[d.GEARNAME.str.upper() == 'CHEVRON TRAP']


def year_sets(year):
    info = get(BASE % year + '?f=json')
    layer = {part: next(l['id'] for l in info['layers'] + info.get('tables', []) if 'Reef' in l['name'] and part in l['name'])
             for part in ('Station', 'Abundance')}
    sets, catch = table(year, layer['Station']), table(year, layer['Abundance'])
    for c in ('TEMPBOTTOM', 'DEPTHSTART', 'LATITUDESTART'):
        sets[c] = pd.to_numeric(sets[c], errors='coerce')
    catch = catch[pd.to_numeric(catch.NUMBERTOTAL, errors='coerce') > 0]
    names = catch.SPECIESSCIENTIFICNAME.fillna('').str.strip().str.upper()
    for sci, name in FISH.items():
        sets[name] = sets.COLLECTIONNUMBER.isin(catch.COLLECTIONNUMBER[names == sci])
    return sets.drop_duplicates('COLLECTIONNUMBER')


if __name__ == '__main__':
    with ThreadPoolExecutor(4) as ex:
        d = pd.concat(ex.map(year_sets, YEARS))
    d = d[(d.LATITUDESTART < 31) & (d.DEPTHSTART * 3.28084).between(60, 200)]
    band = pd.cut(d.TEMPBOTTOM * 9 / 5 + 32, [0, 64, 68, 72, 75, 78, 100])
    out = d.groupby(band, observed=True)[list(FISH.values())].mean().mul(100).round()
    out['sets'] = d.groupby(band, observed=True).size()
    print(out.to_string())
