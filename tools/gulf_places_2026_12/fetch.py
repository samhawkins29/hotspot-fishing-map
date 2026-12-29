#!/usr/bin/env python3
"""Download the raw lists for reefs, wrecks and rigs off Alabama, Mississippi, Louisiana and Texas.

    python3 -I tools/gulf_places_2026_12/fetch.py RAW_DIR          (under a minute; build.py reads RAW_DIR)

Only public government data: the state reef programs of Alabama, Mississippi and Texas, NOAA's national reef list (for Louisiana, whose
own site refuses downloads), BOEM's monthly platform list, NOAA charts (ENC Direct) and NOAA's reef fish survey cameras.
"""
import json, os, sys, time
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlencode
from urllib.request import Request, urlopen

BOX = '-97.8,25.8,-87.5,30.9'
AL = 'https://outdooralabama.com/sites/default/files/{}%20Reef%20Coordinates.xls'
MS = 'https://dmr.ms.gov/wp-content/uploads/'
FILES = {'al_offshore.xls': AL.format('Offshore'), 'al_nearshore.xls': AL.format('Nearshore'), 'al_inshore.xls': AL.format('Inshore'),
         'ms_offshore.xlsx': MS + '2026/07/MS-Artificial-Reef-Master-List-July2026.xlsx', 'ms_inshore.xls': MS + '2023/11/Inshore-Reef-Coordinates-updated-Nov2023.xls',
         'ms_rigs.xlsx': MS + '2019/07/Rigs-to-Reef.xlsx',
         'boem_shape.zip': 'https://www.data.boem.gov/Mapping/Files/platform.zip', 'boem_list.zip': 'https://www.data.boem.gov/Platform/Files/platstrufixed.zip'}
FILES['srtm.nc'] = 'https://coastwatch.pfeg.noaa.gov/erddap/griddap/srtm15plus.nc?z%5B(25.7):1:(31.2)%5D%5B(-98.2):1:(-87.4)%5D'
ENC = 'https://gis.charttools.noaa.gov/arcgis/rest/services/encdirect/{}/MapServer/{}/query'
CHART = {'wreck': [('enc_harbour', 36), ('enc_approach', 39), ('enc_coastal', 33), ('enc_general', 29)],
         'obstruction': [('enc_harbour', 33), ('enc_approach', 36), ('enc_coastal', 30), ('enc_general', 26)],
         'seabed': [('enc_harbour', 71), ('enc_approach', 75), ('enc_coastal', 56), ('enc_general', 47)],
         'name': [('enc_harbour', 41), ('enc_approach', 45), ('enc_coastal', 38), ('enc_general', 34), ('enc_approach', 242), ('enc_coastal', 175), ('enc_general', 124)],
         'obstruction_area': [('enc_harbour', 156), ('enc_approach', 161), ('enc_coastal', 118), ('enc_general', 83)]}
TX = 'https://services1.arcgis.com/1mtXwieMId59thmg/ArcGIS/rest/services/{}/query'
NOAA_REEFS = 'https://coast.noaa.gov/arcgis/rest/services/Hosted/ArtificialReefs/FeatureServer/0/query'
ATLAS = 'https://services2.arcgis.com/C8EMgrsFcRFL6LrL/arcgis/rest/services/Occurrence_of_{}_in_the_Gulf_of_Mexico_2019/FeatureServer/0/query'
FISH = ['Red_Snapper', 'Vermilion_Snapper', 'Lane_Snapper', 'Gag_Grouper', 'Red_Grouper', 'Gray_Triggerfish']


def read(url, tries=4):
    for t in range(tries):
        try:
            return urlopen(Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=90).read()
        except OSError:
            if t == tries - 1:
                raise
            time.sleep(2 * 2 ** t)


def pages(url, step=1000, fmt='geojson', **q):
    out = []
    oid = next(f['name'] for f in json.loads(read(url.removesuffix('/query') + '?f=json'))['fields'] if f['type'] == 'esriFieldTypeOID')
    while True:
        d = json.loads(read(url + '?' + urlencode(dict(where='1=1', outFields='*', outSR=4326, f=fmt, orderByFields=oid, resultOffset=len(out), resultRecordCount=step) | q)))
        if 'error' in d:
            raise SystemExit(f'{url}: {d["error"]}')
        out += d['features']
        if len(d['features']) < step:
            return out


def main(raw):
    os.makedirs(raw, exist_ok=True)
    box = dict(geometry=BOX, geometryType='esriGeometryEnvelope', inSR=4326)

    def save(name, get):
        path = os.path.join(raw, name)
        if os.path.exists(path):
            return
        d = get()
        with open(path, 'wb') as f:
            f.write(d if isinstance(d, bytes) else json.dumps(d).encode())
        print(name, len(d))
    jobs = [(n, lambda u=u: read(u)) for n, u in FILES.items()]
    for kind, layers in CHART.items():
        jobs += [(f'enc_{kind}__{s}__{l}.json', lambda s=s, l=l: pages(ENC.format(s, l), **box)) for s, l in layers]
    jobs += [('tx_structures.json', lambda: pages(TX.format('ARData_Final/FeatureServer/2'), returnCentroid='true', returnGeometry='false', fmt='json')),
             ('tx_sites.json', lambda: pages(TX.format('ARData_Final/FeatureServer/1'))),
             ('noaa_reefs.json', lambda: pages(NOAA_REEFS, 2000, **box))]
    jobs += [(f'cam_{f}.json', lambda f=f: pages(ATLAS.format(f), step=2000, where="SURVEY='SEAMAP Reef Fish Survey'", outFields='LON,LAT,OCCURRENCE', returnGeometry='false', fmt='json')) for f in FISH]
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(lambda j: save(*j), jobs))


if __name__ == '__main__':
    main(sys.argv[1]) if len(sys.argv) == 2 else sys.exit(__doc__)
